// a button per model and the number keys 1 to 9 to pick one,
// returns a function to mark which model is selected
export function createModelSelection(navigation, entries, onSelect) {
	const buttons = entries.map((entry, index) => {
		const button = document.createElement('button');
		button.textContent = `${index + 1} ${entry.name}`;
		button.addEventListener('click', () => onSelect(index));

		navigation.append(button);

		return button;
	});

	addEventListener('keydown', event => {
		const index = Number(event.key) - 1;

		if (index >= 0 && index < entries.length) {
			onSelect(index);
		}
	});

	return selectedIndex => buttons.forEach((button, index) => button.setAttribute('aria-pressed', index == selectedIndex));
}
