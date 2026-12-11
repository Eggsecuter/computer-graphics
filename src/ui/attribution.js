// shows 'title by author, license' with links, the models are licensed under CC BY which requires crediting them
// the values come from the model file, so they are only ever set as text and only http(s) urls become links
export function showAttribution(element, attribution) {
	element.replaceChildren();
	element.hidden = !attribution;

	if (!attribution) {
		return;
	}

	const parts = [];

	if (attribution.title) {
		parts.push(`"`, link(attribution.title, attribution.source), `"`);
	}

	if (attribution.author) {
		parts.push(parts.length ? ' by ' : 'by ', link(attribution.author.text, attribution.author.url));
	}

	if (attribution.license) {
		parts.push(parts.length ? ', ' : '', link(attribution.license.text, attribution.license.url));
	}

	element.append(...parts);
}

function link(text, url) {
	if (!url || !/^https?:\/\//.test(url)) {
		return text;
	}

	const anchor = document.createElement('a');
	anchor.textContent = text;
	anchor.href = url;
	anchor.target = '_blank';
	anchor.rel = 'noopener noreferrer';

	return anchor;
}
