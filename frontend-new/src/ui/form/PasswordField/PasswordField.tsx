import React, {useState} from 'react';
import Field, {IFieldProps} from '../Field';
import PasswordFieldView from './PasswordFieldView';

interface IPasswordFieldProps extends IFieldProps<string> {
    inputProps?: React.InputHTMLAttributes<HTMLInputElement>,
    showSecurityBar?: boolean,
}

function getSecurityLevel(password: string): string | undefined {
    if (!password) {
        return undefined;
    }
    const variety = [/[a-z]/, /[A-Z]/, /\d/, /[!@#$%^&*()_+=|/.,:;[\]{}-]/].filter(pattern => pattern.test(password)).length;
    if (password.length > 8 && variety >= 4) {
        return 'success';
    }
    return password.length >= 6 && variety >= 2 ? 'warning' : 'danger';
}

export default function PasswordField(props: IPasswordFieldProps) {
    const [passwordShown, setPasswordShown] = useState(false);
    return (
        <Field
            {...props}
            emptyValue=''
        >
            {field => (
                <PasswordFieldView
                    className={props.className}
                    disabled={props.disabled}
                    errors={field.errors}
                    id={field.id}
                    inputRef={field.inputRef}
                    inputProps={{
                        ...props.inputProps,
                        name: props.name,
                        type: passwordShown ? 'text' : 'password',
                        value: field.value ?? '',
                        onBlur: field.onBlur,
                        onChange: event => field.onChange(event.target.value),
                        'aria-invalid': Boolean(field.errors?.length),
                    }}
                    onShowButtonClick={() => setPasswordShown(shown => !shown)}
                    required={props.required}
                    securityLevel={props.showSecurityBar ? getSecurityLevel(field.value) : undefined}
                    showSecurityBar={props.showSecurityBar}
                    showSecurityIcon
                    size={props.size}
                />
            )}
        </Field>
    );
}
