import React from 'react';
import Field, {IFieldProps} from '../Field';
import CheckboxFieldView from './CheckboxFieldView';

export default function CheckboxField(props: IFieldProps<boolean>) {
    return (
        <Field
            {...props}
            emptyValue={false}
            inlineLabel
        >
            {field => (
                <CheckboxFieldView
                    className={props.className}
                    disabled={props.disabled}
                    errors={field.errors}
                    id={field.id}
                    inputRef={field.inputRef}
                    inputProps={{
                        checked: Boolean(field.value),
                        name: props.name,
                        type: 'checkbox',
                        onBlur: field.onBlur,
                        onChange: event => field.onChange(event.target.checked),
                    }}
                    label={props.label}
                    required={props.required}
                    size={props.size}
                />
            )}
        </Field>
    );
}
