<script lang="ts">
	import FormGroup from './FormGroup.svelte';
	import TextInput from './inputs/TextInput.svelte';
	import NumberInput from './inputs/NumberInput.svelte';
	import SelectInput from './inputs/SelectInput.svelte';
	import RangeInput from './inputs/RangeInput.svelte';
	import CheckboxInput from './inputs/CheckboxInput.svelte';
	import ColorPickerInput from './inputs/ColorPickerInput.svelte';

	let { isInvalid = false, hasWarning = false }: { isInvalid?: boolean; hasWarning?: boolean } =
		$props();
</script>

<FormGroup class="fixture-columns">
	<TextInput
		label="A long text label that can wrap"
		{isInvalid}
		invalidMessage="A long validation message that can wrap."
		{hasWarning}
		warningMessage="A warning shown at the same time."
	/>
	<NumberInput label="Number" />
	<SelectInput label="Choice"><option>One</option></SelectInput>
	<RangeInput label="Range" value={1} min={0} max={10} step={1} />
	<CheckboxInput label="A checkbox label that can wrap" />
	<ColorPickerInput
		label="Colors"
		name="colors"
		options={[{ value: 'blue', label: 'Blue', hex: '#5687c8' }]}
		value="blue"
		onchange={() => {}}
	/>
</FormGroup>
