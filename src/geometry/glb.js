import { compose, determinant3, identity, multiply, normalMatrix } from '../math.js';
import { Geometry } from './geometry.js';

// glb container: 12 byte header followed by chunks, each with an 8 byte header (length, type)
const glbMagic = 0x46546c67; // 'glTF'
const jsonChunk = 0x4e4f534a; // 'JSON'
const binaryChunk = 0x004e4942; // 'BIN\0'

const triangles = 4;

const componentReaders = {
	5120: { size: 1, read: (view, offset) => view.getInt8(offset), normalize: value => Math.max(value / 127, -1) },
	5121: { size: 1, read: (view, offset) => view.getUint8(offset), normalize: value => value / 255 },
	5122: { size: 2, read: (view, offset) => view.getInt16(offset, true), normalize: value => Math.max(value / 32767, -1) },
	5123: { size: 2, read: (view, offset) => view.getUint16(offset, true), normalize: value => value / 65535 },
	5125: { size: 4, read: (view, offset) => view.getUint32(offset, true), normalize: value => value },
	5126: { size: 4, read: (view, offset) => view.getFloat32(offset, true), normalize: value => value }
};

const componentCounts = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

// these change how the vertex data is stored, without them the geometry can't be read
const unsupportedExtensions = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_mesh_quantization'];

// loads a glb file, returns one part per primitive with its geometry and material description
export async function loadGlb(url) {
	url = new URL(url, location.href);

	const response = await fetch(url);

	if (!response.ok) {
		throw new Error(`could not load ${url}: ${response.status}`);
	}

	try {
		return parseGlb(await response.arrayBuffer());
	} catch (error) {
		throw new Error(`could not parse ${url}: ${error.message}`, { cause: error });
	}
}

// reads the default scene with all node transforms applied, returns its parts and the attribution of the file
// geometry: positions, normals, texcoords (TEXCOORD_0) and indices; material: albedo (with alpha) and emissive color and texture, alpha mode, double sidedness
export function parseGlb(buffer) {
	const { json, binary } = readChunks(buffer);

	for (const extension of json.extensionsRequired ?? []) {
		if (unsupportedExtensions.includes(extension)) {
			throw new Error(`extension ${extension} is not supported`);
		}
	}

	const gltf = new Gltf(json, binary);
	const parts = [];

	const visit = (nodeIndex, parentTransform) => {
		const node = json.nodes[nodeIndex];
		const transform = multiply(parentTransform, localTransform(node));

		if (node.mesh != null) {
			for (const primitive of json.meshes[node.mesh].primitives) {
				if ((primitive.mode ?? triangles) != triangles) {
					console.warn(`skipping primitive with mode ${primitive.mode} in mesh ${node.mesh}, only triangles are supported`);

					continue;
				}

				parts.push({
					geometry: gltf.geometry(primitive, transform),
					material: gltf.material(primitive.material)
				});
			}
		}

		for (const child of node.children ?? []) {
			visit(child, transform);
		}
	};

	const scene = json.scenes?.[json.scene ?? 0];

	// files without scenes are allowed, then every root node is drawn
	const rootNodes = scene?.nodes ?? rootNodesOf(json.nodes ?? []);

	for (const node of rootNodes) {
		visit(node, identity());
	}

	return { parts, attribution: readAttribution(json.asset) };
}

function readChunks(buffer) {
	const view = new DataView(buffer);

	if (buffer.byteLength < 12 || view.getUint32(0, true) != glbMagic) {
		throw new Error('not a glb file');
	}

	if (view.getUint32(4, true) != 2) {
		throw new Error(`glb version ${view.getUint32(4, true)} is not supported`);
	}

	let json = null;
	let binary = null;

	for (let offset = 12; offset + 8 <= buffer.byteLength;) {
		const length = view.getUint32(offset, true);
		const type = view.getUint32(offset + 4, true);
		const data = new Uint8Array(buffer, offset + 8, length);

		if (type == jsonChunk) {
			json = JSON.parse(new TextDecoder().decode(data));
		} else if (type == binaryChunk && !binary) {
			binary = data;
		}

		offset += 8 + length;
	}

	if (!json) {
		throw new Error('glb file has no json chunk');
	}

	return { json, binary };
}

// sketchfab stores credits in asset.extras as 'name (url)' strings, other exporters may only set asset.copyright
// returns null when the file has no credits
function readAttribution(asset = {}) {
	const extras = asset.extras ?? {};

	if (!extras.title && !extras.author && !extras.license && !asset.copyright) {
		return null;
	}

	return {
		title: extras.title ?? null,
		source: extras.source ?? null,
		author: extras.author ? splitLink(extras.author) : asset.copyright ? { text: asset.copyright, url: null } : null,
		license: extras.license ? splitLink(extras.license) : null
	};
}

// 'Zackary (https://sketchfab.com/Zackary)' becomes { text: 'Zackary', url: 'https://sketchfab.com/Zackary' }
function splitLink(value) {
	const match = String(value).match(/^(.*?)\s*\((https?:\/\/[^)\s]+)\)$/);

	return match ? { text: match[1], url: match[2] } : { text: String(value), url: null };
}

// the node's transform is either a matrix or translation, rotation (quaternion) and scale
function localTransform(node) {
	if (node.matrix) {
		return new Float32Array(node.matrix);
	}

	return compose(node.translation ?? [0, 0, 0], node.rotation ?? [0, 0, 0, 1], node.scale ?? [1, 1, 1]);
}

function rootNodesOf(nodes) {
	const children = new Set(nodes.flatMap(node => node.children ?? []));

	return nodes.map((node, index) => index).filter(index => !children.has(index));
}

class Gltf {
	#json;
	#binary;
	#materials = new Map();
	#images = new Map();

	constructor(json, binary) {
		this.#json = json;
		this.#binary = binary;
	}

	geometry(primitive, transform) {
		const { POSITION, NORMAL, TEXCOORD_0 } = primitive.attributes;

		if (POSITION == null) {
			throw new Error('primitive has no positions');
		}

		const positions = this.#accessor(POSITION);
		const normals = NORMAL != null ? this.#accessor(NORMAL) : null;
		const texcoords = TEXCOORD_0 != null ? this.#accessor(TEXCOORD_0) : null;
		const vertexCount = positions.length / 3;

		// primitives without indices draw their vertices in order
		const indices = primitive.indices != null ? this.#accessor(primitive.indices) : [...Array(vertexCount).keys()];

		const geometry = new Geometry();
		const normalTransform = normalMatrix(transform);

		for (let vertex = 0; vertex < vertexCount; vertex++) {
			geometry.positions.push(...transformPoint(transform, positions, vertex * 3));
			geometry.normals.push(...(normals ? transformNormal(normalTransform, normals, vertex * 3) : [0, 0, 0]));
			geometry.texcoords.push(...(texcoords ? [texcoords[vertex * 2], texcoords[vertex * 2 + 1]] : [0, 0]));
		}

		// a mirroring transform turns the triangles inside out, swapping two corners restores the winding
		const mirrored = determinant3(transform) < 0;

		for (let index = 0; index + 2 < indices.length; index += 3) {
			const [a, b, c] = [indices[index], indices[index + 1], indices[index + 2]];

			mirrored ? geometry.addTriangle(a, c, b) : geometry.addTriangle(a, b, c);
		}

		return normals ? geometry : flatShaded(geometry);
	}

	// the albedo comes from the base color (metallic roughness) or the diffuse color (specular glossiness extension)
	// the emissive color is scaled by KHR_materials_emissive_strength, which allows values above 1
	material(index) {
		if (index == null) {
			return { name: 'default', doubleSided: false };
		}

		if (!this.#materials.has(index)) {
			const material = this.#json.materials[index];
			const specularGlossiness = material.extensions?.KHR_materials_pbrSpecularGlossiness;

			const name = material.name ?? `material ${index}`;

			const color = specularGlossiness?.diffuseFactor ?? material.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1];
			const texture = specularGlossiness ? specularGlossiness.diffuseTexture : material.pbrMetallicRoughness?.baseColorTexture;

			const emissiveStrength = material.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
			const emissive = (material.emissiveFactor ?? [0, 0, 0]).map(value => value * emissiveStrength);

			this.#materials.set(index, {
				name,
				diffuse: color.slice(0, 3),
				diffuseMap: this.#materialTexture(texture, name, 'albedo'),
				emissive,
				emissiveMap: this.#materialTexture(material.emissiveTexture, name, 'emissive'),

				// the alpha of the albedo color and texture is ignored (OPAQUE), cuts holes (MASK) or blends with what's behind (BLEND)
				opacity: color[3] ?? 1,
				alphaMode: material.alphaMode ?? 'OPAQUE',
				alphaCutoff: material.alphaCutoff ?? 0.5,

				// thin surfaces like panels or leaves are only modeled once and have to be visible from both sides
				doubleSided: material.doubleSided ?? false
			});
		}

		return this.#materials.get(index);
	}

	// texture info as stored in a material, null when the material has no such texture
	#materialTexture(texture, materialName, purpose) {
		if (!texture) {
			return null;
		}

		if ((texture.texCoord ?? 0) != 0) {
			console.warn(`material ${materialName} uses TEXCOORD_${texture.texCoord} for its ${purpose} texture, only TEXCOORD_0 is supported`);
		}

		return this.#textureImage(texture.index);
	}

	// images are returned as blobs, the same image is the same blob so its texture is only created once
	#textureImage(textureIndex) {
		const imageIndex = this.#json.textures[textureIndex].source;

		if (imageIndex == null) {
			return null;
		}

		if (!this.#images.has(imageIndex)) {
			const image = this.#json.images[imageIndex];

			if (image.bufferView == null) {
				console.warn(`image ${imageIndex} is not embedded in the glb file, external images are not supported`);
				this.#images.set(imageIndex, null);
			} else {
				this.#images.set(imageIndex, new Blob([this.#bufferView(image.bufferView)], { type: image.mimeType }));
			}
		}

		return this.#images.get(imageIndex);
	}

	#bufferView(index) {
		const bufferView = this.#json.bufferViews[index];

		if (bufferView.buffer != 0 || !this.#binary) {
			throw new Error(`buffer view ${index} does not point into the glb binary chunk, external buffers are not supported`);
		}

		return this.#binary.subarray(bufferView.byteOffset ?? 0, (bufferView.byteOffset ?? 0) + bufferView.byteLength);
	}

	// returns the accessor's values as a flat array of numbers, normalized integers are converted to floats
	#accessor(index) {
		const accessor = this.#json.accessors[index];
		const reader = componentReaders[accessor.componentType];
		const componentCount = componentCounts[accessor.type];

		if (accessor.sparse) {
			throw new Error(`accessor ${index} is sparse, sparse accessors are not supported`);
		}

		const values = new Array(accessor.count * componentCount);

		// accessors without a buffer view are all zeros
		if (accessor.bufferView == null) {
			return values.fill(0);
		}

		const data = this.#bufferView(accessor.bufferView);
		const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
		const stride = this.#json.bufferViews[accessor.bufferView].byteStride ?? reader.size * componentCount;
		const offset = accessor.byteOffset ?? 0;

		for (let element = 0; element < accessor.count; element++) {
			for (let component = 0; component < componentCount; component++) {
				const value = reader.read(view, offset + element * stride + component * reader.size);

				values[element * componentCount + component] = accessor.normalized ? reader.normalize(value) : value;
			}
		}

		return values;
	}
}

function transformPoint(matrix, values, offset) {
	const [x, y, z] = [values[offset], values[offset + 1], values[offset + 2]];

	return [
		matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
		matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
		matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]
	];
}

// normal matrix is a column-major 3x3 matrix
function transformNormal(matrix, values, offset) {
	const [x, y, z] = [values[offset], values[offset + 1], values[offset + 2]];

	const normal = [
		matrix[0] * x + matrix[3] * y + matrix[6] * z,
		matrix[1] * x + matrix[4] * y + matrix[7] * z,
		matrix[2] * x + matrix[5] * y + matrix[8] * z
	];

	const length = Math.hypot(...normal) || 1;

	return normal.map(value => value / length);
}

// primitives without normals are shaded flat, every triangle gets its own three vertices
function flatShaded(source) {
	const geometry = new Geometry();
	const corner = index => source.positions.slice(index * 3, index * 3 + 3);
	const texcoord = index => source.texcoords.slice(index * 2, index * 2 + 2);

	for (let index = 0; index < source.indices.length; index += 3) {
		const [a, b, c] = source.indices.slice(index, index + 3);
		const normal = computeFaceNormal(corner(a), corner(b), corner(c));

		geometry.addTriangle(
			geometry.addVertex(corner(a), normal, texcoord(a)),
			geometry.addVertex(corner(b), normal, texcoord(b)),
			geometry.addVertex(corner(c), normal, texcoord(c))
		);
	}

	return geometry;
}

function computeFaceNormal(a, b, c) {
	const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
	const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
	const length = Math.hypot(...normal) || 1;

	return normal.map(value => value / length);
}
