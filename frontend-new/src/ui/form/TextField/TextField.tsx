import React from 'react';
import Field, {IFieldProps} from '../Field';
import TextFieldView from './TextFieldView';

interface ITextFieldProps extends IFieldProps<string> {
    placeholder?: string,
    inputProps?: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    autoHeight?: boolean,
}

export default function TextField(props: ITextFieldProps) {
    const {name, className, disabled, inputProps, placeholder, required, autoHeight, size} = props;
    return (
        <Field
            {...props}
            emptyValue=''
        >
            {field => (
                <TextFieldView
                    autoHeight={autoHeight}
                    className={className}
                    disabled={disabled}
                    errors={field.errors}
                    id={field.id}
                    inputRef={field.inputRef}
                    inputProps={{
                        ...inputProps,
                        name,
                        placeholder,
                        value: field.value ?? '',
                        onBlur: field.onBlur,
                        onChange: event => field.onChange(event.target.value),
                        'aria-invalid': Boolean(field.errors?.length),
                    }}
                    required={required}
                    size={size}
                />
            )}
        </Field>
    );
}
