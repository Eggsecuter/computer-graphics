export async function loadMtl(url) {
	const response = await fetch(url);

	if (!response.ok) {
		throw new Error(`could not load ${url}: ${response.status}`);
	}

	return parseMtl(await response.text(), url);
}

// returns a map from material name to material description, texture paths are resolved relative to baseUrl
// supports Kd, Ks, Ke, Ns and map_Kd, everything else (Ka, d, illum, ...) is ignored
export function parseMtl(text, baseUrl) {
	const materials = new Map();
	let material = null;

	for (const line of text.split(/\r?\n/)) {
		const [keyword, ...values] = line.trim().split(/\s+/);
		const color = () => values.slice(0, 3).map(Number);

		if (keyword == 'newmtl') {
			material = { name: values.join(' ') };
			materials.set(material.name, material);

			continue;
		}

		if (!material) {
			continue;
		}

		switch (keyword) {
			case 'Kd': material.diffuse = color(); break;
			case 'Ks': material.specular = color(); break;
			case 'Ke': material.emissive = color(); break;
			case 'Ns': material.shininess = Number(values[0]); break;

			// options like -s or -o are skipped, the file name is the last value (paths with spaces are not supported)
			case 'map_Kd': material.diffuseMap = new URL(values.at(-1).replaceAll('\\', '/'), baseUrl).href; break;
		}
	}

	return materials;
}
