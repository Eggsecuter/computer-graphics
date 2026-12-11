// builds a checkbox per effect and a slider per parameter, the inputs write straight into the effects,
// which the post processor reads every frame, so nothing else has to be notified
export function createEffectsPanel(element, effects) {
	element.replaceChildren(...effects.map(createEffectControls));
}

function createEffectControls(effect) {
	// a disabled fieldset disables all its inputs except those in its legend, so the checkbox stays usable
	const fieldset = document.createElement('fieldset');
	fieldset.disabled = !effect.enabled;

	const legend = document.createElement('legend');
	const label = document.createElement('label');
	const checkbox = document.createElement('input');
	checkbox.type = 'checkbox';
	checkbox.checked = effect.enabled;

	checkbox.addEventListener('change', () => {
		effect.enabled = checkbox.checked;
		fieldset.disabled = !checkbox.checked;
	});

	label.append(checkbox, effect.name);
	legend.append(label);
	fieldset.append(legend);

	for (const parameter of Object.values(effect.parameters)) {
		fieldset.append(createSlider(parameter));
	}

	return fieldset;
}

function createSlider(parameter) {
	const label = document.createElement('label');
	label.className = 'parameter';

	const name = document.createElement('span');
	name.textContent = parameter.label;

	const slider = document.createElement('input');
	slider.type = 'range';
	slider.min = parameter.min;
	slider.max = parameter.max;
	slider.step = parameter.step;
	slider.value = parameter.value;

	const output = document.createElement('output');

	// as many decimals as the step has, so 0.01 shows 0.50 and 1 shows 8
	const decimals = (String(parameter.step).split('.')[1] ?? '').length;
	const show = () => output.textContent = parameter.value.toFixed(decimals);

	slider.addEventListener('input', () => {
		parameter.value = slider.valueAsNumber;
		show();
	});

	show();
	label.append(name, slider, output);

	return label;
}
