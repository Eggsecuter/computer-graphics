import { loadMtl } from '../materials/mtl.js';
import { Geometry } from './geometry.js';

// loads an obj file and its material libraries, returns one part per material used
export async function loadObj(url) {
	url = new URL(url, location.href);

	const response = await fetch(url);

	if (!response.ok) {
		throw new Error(`could not load ${url}: ${response.status}`);
	}

	const { parts, materialLibraries } = parseObj(await response.text());
	const materials = new Map();

	for (const library of materialLibraries) {
		try {
			for (const [name, material] of await loadMtl(new URL(library, url))) {
				materials.set(name, material);
			}
		} catch (error) {
			console.warn(`${url}: material library ${library} is not available, using the default material`, error);
		}
	}

	return parts.map(part => ({
		geometry: part.geometry,
		material: materials.get(part.materialName) ?? { name: part.materialName ?? 'default' }
	}));
}

// supports v, vt, vn, f, mtllib and usemtl, everything else is ignored
export function parseObj(text) {
	const positions = [];
	const texcoords = [];
	const normals = [];

	const materialLibraries = [];
	const parts = new Map();
	let part = null;

	const usePart = materialName => {
		if (!parts.has(materialName)) {
			parts.set(materialName, { materialName, geometry: new Geometry() });
		}

		part = parts.get(materialName);
	};

	// obj indices are 1-based, negative ones count back from the end of the list
	const resolve = (list, index) => list[index < 0 ? list.length + index : index - 1];

	for (const line of text.split(/\r?\n/)) {
		const [keyword, ...values] = line.trim().split(/\s+/);

		switch (keyword) {
			case 'v':
				positions.push(values.slice(0, 3).map(Number));
				break;

			case 'vt':
				texcoords.push(values.slice(0, 2).map(Number));
				break;

			case 'vn':
				normals.push(values.slice(0, 3).map(Number));
				break;

			case 'mtllib':
				materialLibraries.push(values.join(' '));
				break;

			case 'usemtl':
				usePart(values.join(' '));
				break;

			case 'f': {
				if (!part) {
					usePart(null);
				}

				const corners = values.map(value => {
					const [positionIndex, texcoordIndex, normalIndex] = value.split('/');

					return {
						position: resolve(positions, Number(positionIndex)),
						texcoord: texcoordIndex ? resolve(texcoords, Number(texcoordIndex)) : [0, 0],
						normal: normalIndex ? resolve(normals, Number(normalIndex)) : null
					};
				});

				// faces without normals are shaded flat
				const faceNormal = computeFaceNormal(corners[0].position, corners[1].position, corners[2].position);
				const indices = corners.map(corner => part.geometry.addVertex(corner.position, corner.normal ?? faceNormal, corner.texcoord));

				// polygons are split into a triangle fan
				for (let index = 1; index < indices.length - 1; index++) {
					part.geometry.addTriangle(indices[0], indices[index], indices[index + 1]);
				}

				break;
			}
		}
	}

	return { parts: [...parts.values()], materialLibraries };
}

function computeFaceNormal(a, b, c) {
	const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
	const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
	const length = Math.hypot(...normal) || 1;

	return normal.map(value => value / length);
}
