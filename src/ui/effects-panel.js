// builds a checkbox per effect and a slider per parameter, the inputs write straight into the effects,
// which the post processor reads every frame, so nothing else has to be notified
// the tone mapping always runs where needed, so it comes last and can't be moved
export function createEffectsPanel(element, effects, toneMapping) {
	const fieldsets = new Map(effects.map(effect => [effect, createEffectControls(effect, move)]));
	const toneMappingFieldset = createEffectControls(toneMapping);

	// the post processor holds the same array, so reordering it in place changes the render order
	function move(effect, offset) {
		const from = effects.indexOf(effect);
		const to = from + offset;

		if (to < 0 || to >= effects.length) {
			return;
		}

		[effects[from], effects[to]] = [effects[to], effects[from]];
		update();
	}

	// re-appending existing nodes moves them, so checkbox and slider state is kept
	function update() {
		element.replaceChildren(...effects.map(effect => fieldsets.get(effect)), toneMappingFieldset);

		effects.forEach((effect, index) => {
			const fieldset = fieldsets.get(effect);
			fieldset.querySelector('.up').disabled = index == 0;
			fieldset.querySelector('.down').disabled = index == effects.length - 1;
		});
	}

	update();
}

function createEffectControls(effect, move) {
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

	// in the legend, so they stay usable while the effect is disabled
	if (move) {
		const up = createMoveButton('up', '↑', `Move ${effect.name} up`, () => move(effect, -1));
		const down = createMoveButton('down', '↓', `Move ${effect.name} down`, () => move(effect, 1));

		legend.append(up, down);
	}

	fieldset.append(legend);

	for (const parameter of Object.values(effect.parameters)) {
		fieldset.append(createSlider(parameter));
	}

	return fieldset;
}

function createMoveButton(className, text, title, action) {
	const button = document.createElement('button');
	button.type = 'button';
	button.className = className;
	button.textContent = text;
	button.title = title;
	button.setAttribute('aria-label', title);
	button.addEventListener('click', action);

	return button;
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
