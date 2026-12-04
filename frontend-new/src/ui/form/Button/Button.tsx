import React, {useState} from 'react';
import {useDispatch, useSelector} from '@steroidsjs/core/hooks';
import {goToRoute} from '@steroidsjs/core/actions/router';
import {buildUrl, getRouteProp} from '@steroidsjs/core/reducers/router';
import {useFormContext} from 'react-hook-form';
import ButtonView, {TButtonViewProps} from './ButtonView';

interface IButtonProps extends Omit<TButtonViewProps, 'onClick'> {
    onClick?: (event: React.MouseEvent<HTMLElement>) => unknown,
    toRoute?: string,
    toRouteParams?: Record<string, unknown>,
    showQueryParams?: boolean,
}

export default function Button({
    toRoute, toRouteParams, showQueryParams, onClick, color = 'primary', size = 'md', ...props
}: IButtonProps) {
    const dispatch = useDispatch();
    const routePath = useSelector(state => toRoute ? getRouteProp(state, toRoute, 'path') : null);
    const form = useFormContext();
    const submitting = props.type === 'submit' && form?.formState.isSubmitting;
    const [pending, setPending] = useState(false);
    const isLoading = props.isLoading || pending;
    const disabled = props.disabled || submitting || isLoading;
    const url = props.url || (routePath ? buildUrl(routePath, toRouteParams) : undefined);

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
                if (toRoute && !event.ctrlKey && !event.shiftKey && !event.metaKey && !event.altKey && !props.target) {
                    event.preventDefault();
                    dispatch(goToRoute(toRoute, toRouteParams, false, showQueryParams));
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
            tag={props.tag || (url || props.href || props.link ? 'a' : 'button')}
            url={url}
        >
            {props.label ?? props.children}
        </ButtonView>
    );
}
