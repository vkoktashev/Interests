import {LuX} from 'react-icons/lu';
import React, {useEffect, useRef} from 'react';
import {useBem} from 'application/hooks';
import './TextFieldView.scss';

type TTextFieldInputProps = {
	name?: string,
	onChange?: (value: string | React.ChangeEvent<HTMLTextAreaElement>) => void,
	onKeyUp?: React.KeyboardEventHandler,
	value?: string | number,
	placeholder?: string,
	disabled?: boolean,
	required?: boolean,
} & React.TextareaHTMLAttributes<HTMLTextAreaElement>;

type TTextFieldViewProps = {
	className?: string,
	style?: React.CSSProperties,
	size?: 'sm' | 'md' | 'lg' | string,
	errors?: any,
	autoHeight?: boolean,
	showClear?: boolean,
	id?: string,
	disabled?: boolean,
	required?: boolean,
	inputProps: TTextFieldInputProps,
	inputRef?: (input: HTMLTextAreaElement | null) => void,
	onClear?: () => void,
};

function TextFieldView(props: TTextFieldViewProps) {
	const bem = useBem('AppTextFieldView');
	const textareaRef = useRef<HTMLTextAreaElement | null>(null);
	const isDisabled = !!(props.disabled ?? props.inputProps?.disabled);
	const isFilled = String(props.inputProps?.value ?? '').length > 0;

	useEffect(() => {
		if (!props.autoHeight || !textareaRef?.current) {
			return;
		}

		const inputElement = textareaRef.current;
		const inputElementComputedStyles = window.getComputedStyle(inputElement);
		const borderTopWidth = parseInt(inputElementComputedStyles.borderTopWidth, 10) || 0;
		const borderBottomWidth = parseInt(inputElementComputedStyles.borderBottomWidth, 10) || 0;

		// Reset height before recalculation so shrinking works too.
		inputElement.style.height = 'auto';
		inputElement.style.height = `${inputElement.scrollHeight + borderTopWidth + borderBottomWidth}px`;
	}, [textareaRef, props.inputProps?.value, props.autoHeight]);

	return (
		<div
			className={bem(bem.block({
				hasError: Boolean(props.errors?.length),
				filled: isFilled,
				size: props.size,
				disabled: isDisabled,
				hasClear: !!(props.showClear && !isDisabled),
			}), props.className)}
			style={props.style}
		>
			<textarea
				{...props.inputProps}
				ref={element => {
					textareaRef.current = element;
					props.inputRef?.(element);
				}}
				className={bem.element('textarea')}
				id={props.id}
				placeholder={props.inputProps?.placeholder}
				disabled={isDisabled}
				required={props.required ?? props.inputProps?.required}
			/>

			{props.showClear && !isDisabled && isFilled && (
				<button type='button' aria-label='Очистить поле' className={bem.element('clear')} onClick={props.onClear}>
					<LuX aria-hidden />
				</button>
			)}
		</div>
	);
}

export default TextFieldView;
