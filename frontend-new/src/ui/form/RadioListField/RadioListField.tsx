import React from 'react';
import Field, {IFieldProps} from '../Field';
import RadioFieldView from '../RadioField/RadioFieldView';
import RadioListFieldView from './RadioListFieldView';

type TRadioValue = string | number | boolean;

interface IRadioListFieldProps extends IFieldProps<TRadioValue | null> {
    items: {id: TRadioValue, label: string,}[],
}

export default function RadioListField(props: IRadioListFieldProps) {
    return (
        <Field
            {...props}
            emptyValue={null}
        >
            {field => (
                <div
                    id={field.id}
                    role='radiogroup'
                    aria-label={typeof props.label === 'string' ? props.label : undefined}
                >
                    <RadioListFieldView
                        className={props.className}
                        disabled={props.disabled}
                        items={props.items}
                        onItemSelect={field.onChange}
                        renderItem={({key, inputProps, ...item}) => (
                            <RadioFieldView
                                {...item}
                                key={key}
                                disabled={inputProps.disabled}
                                inputProps={{...inputProps,
                                    name: props.name || field.id,
                                    onBlur: field.onBlur}}
                            />
                        )}
                        selectedIds={field.value == null ? [] : [field.value]}
                        size={props.size}
                    />
                </div>
            )}
        </Field>
    );
}
