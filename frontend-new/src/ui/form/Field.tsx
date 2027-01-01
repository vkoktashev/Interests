import React, {useId} from 'react';
import {useBem} from 'application/hooks';
import {useController} from 'react-hook-form';
import './Field.scss';

export interface IFieldProps<T> {
    name?: string,
    value?: T,
    onChange?: (value: T) => void,
    onBlur?: () => void,
    label?: React.ReactNode,
    className?: string,
    fieldLayoutClassName?: string,
    size?: string,
    disabled?: boolean,
    required?: boolean,
    errors?: string[],
}

export interface IFieldBinding<T> {
    id: string,
    value: T,
    onChange: (value: T) => void,
    onBlur?: () => void,
    inputRef?: (input: HTMLElement | null) => void,
    errors?: string[],
}

type TFieldProps<T> = Omit<IFieldProps<T>, 'className' | 'disabled'> & {
    emptyValue: T,
    inlineLabel?: boolean,
    children: (binding: IFieldBinding<T>) => React.ReactNode,
};

type TFieldLayoutProps<T> = Pick<TFieldProps<T>, 'children' | 'label' | 'size' | 'required' | 'inlineLabel' | 'fieldLayoutClassName'> & {
    binding: Omit<IFieldBinding<T>, 'id'>,
};

function FieldLayout<T>(props: TFieldLayoutProps<T>) {
    const bem = useBem('FieldLayoutView');
    const id = useId();
    const {binding, children, label, size, required, inlineLabel, fieldLayoutClassName} = props;
    return (
        <div className={bem(bem.block(), fieldLayoutClassName)}>
            {!!label && !inlineLabel && (
                <label
                    htmlFor={id}
                    className={bem.element('label', {
                        required,
                        size,
                    })}
                >
                    {label}
                    :
                </label>
            )}
            <div className={bem.element('field')}>
                {children({
                    ...binding,
                    id,
                })}
                {!!binding.errors?.length && (
                    <div
                        id={id + '-errors'}
                        className={bem.element('invalid-feedback')}
                        role='alert'
                    >
                        {binding.errors.map((error, index) => (
                            <div
                                key={index}
                                className={bem.element('error-message')}
                            >
                                <span className={bem.element('error-text', {size: size || 'md'})}>{error}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

function ControlledField<T>(props: TFieldProps<T> & {name: string,}) {
    const {field, fieldState} = useController({
        name: props.name,
        defaultValue: props.emptyValue,
        rules: {required: props.required ? __('Заполните это поле') : false},
    });

    return (
        <FieldLayout
            {...props}
            binding={{
                value: field.value === undefined ? props.emptyValue : field.value,
                onChange: value => {
                    field.onChange(value);
                    props.onChange?.(value);
                },
                onBlur: () => {
                    field.onBlur();
                    props.onBlur?.();
                },
                inputRef: field.ref,
                errors: fieldState.error?.message ? [...(props.errors || []), fieldState.error.message] : props.errors,
            }}
        />
    );
}

export default function Field<T>(props: TFieldProps<T>) {
    if (props.name) {
        return (
            <ControlledField
                {...props}
                name={props.name}
            />
        );
    }

    return (
        <FieldLayout
            {...props}
            binding={{
                value: props.value === undefined ? props.emptyValue : props.value,
                onChange: value => props.onChange?.(value),
                onBlur: props.onBlur,
                errors: props.errors,
            }}
        />
    );
}
