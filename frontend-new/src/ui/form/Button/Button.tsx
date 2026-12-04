import React, {useState} from 'react';
import {useFormContext} from 'react-hook-form';
import {getRouteHref, TRouteParams} from 'routing/navigation';
import ButtonView, {TButtonViewProps} from './ButtonView';

export interface IButtonProps extends Omit<TButtonViewProps, 'onClick'> {
    onClick?: (event: React.MouseEvent<HTMLElement>) => unknown,
    toRoute?: string,
    toRouteParams?: TRouteParams,
    showQueryParams?: boolean,
}

export default function Button({
    toRoute, toRouteParams, showQueryParams, onClick, color = 'primary', size = 'md', ...props
}: IButtonProps) {
    const form = useFormContext();
    const submitting = props.type === 'submit' && form?.formState.isSubmitting;
    const [pending, setPending] = useState(false);
    const isLoading = props.isLoading || pending;
    const disabled = props.disabled || submitting || isLoading;
    const to = toRoute ? getRouteHref(toRoute, toRouteParams, showQueryParams) : undefined;

    return (
        <ButtonView
            {...props}
            color={color}
            disabled={disabled}
            isLoading={isLoading}
            onClick={event => {
                event.stopPropagation();
                if (disabled) {
                    event.preventDefault();
                    return;
                }
                if (props.href === '#' && !to && !props.url) {
                    event.preventDefault();
                }
                const result = onClick?.(event);
                if (result instanceof Promise) {
                    setPending(true);
                    const finish = () => setPending(false);
                    result.then(finish, finish);
                }
            }}
            size={size}
            submitting={submitting}
            tag={props.tag || (to || props.url || props.href || props.link ? 'a' : 'button')}
            to={props.url || props.href ? undefined : to}
        >
            {props.label ?? props.children}
        </ButtonView>
    );
}
