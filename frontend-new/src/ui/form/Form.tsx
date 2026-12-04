import React, {useRef} from 'react';
import {FieldValues, FormProvider, SubmitHandler, UseFormReturn} from 'react-hook-form';
import {useBem} from '@steroidsjs/core/hooks';

interface IFormProps<T extends FieldValues> {
    methods: UseFormReturn<T>,
    onSubmit?: SubmitHandler<T>,
    className?: string,
    children: React.ReactNode,
}

export default function Form<T extends FieldValues>({methods, onSubmit, className, children}: IFormProps<T>) {
    const bem = useBem('FormView');
    const submitting = useRef(false);

    return (
        <FormProvider {...methods}>
            <form
                className={bem(bem.block(), className)}
                onSubmit={async event => {
                    event.preventDefault();
                    if (!onSubmit || submitting.current) {
                        return;
                    }

                    submitting.current = true;
                    try {
                        await methods.handleSubmit(onSubmit)(event);
                    } finally {
                        submitting.current = false;
                    }
                }}
            >
                {children}
            </form>
        </FormProvider>
    );
}
