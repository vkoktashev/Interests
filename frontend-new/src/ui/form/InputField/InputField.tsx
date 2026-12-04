import React from 'react';
import Field, {IFieldProps} from '../Field';
import InputFieldView from './InputFieldView';

interface IInputFieldProps extends IFieldProps<string> {
    placeholder?: string,
    inputProps?: React.InputHTMLAttributes<HTMLInputElement>,
    showClear?: boolean,
    type?: 'text' | 'email',
}

export default function InputField(props: IInputFieldProps) {
    const {name, className, disabled, inputProps, placeholder, required, showClear, size, type = 'text'} = props;
    return (
        <Field
            {...props}
            emptyValue=''
        >
            {field => (
                <InputFieldView
                    className={className}
                    disabled={disabled}
                    errors={field.errors}
                    id={field.id}
                    inputRef={field.inputRef}
                    inputProps={{
                        ...inputProps,
                        name,
                        type,
                        value: field.value ?? '',
                        onBlur: field.onBlur,
                        onChange: event => field.onChange(event.target.value),
                        'aria-invalid': Boolean(field.errors?.length),
                    }}
                    onClear={() => field.onChange('')}
                    placeholder={placeholder}
                    required={required}
                    showClear={showClear}
                    size={size}
                />
            )}
        </Field>
    );
}
