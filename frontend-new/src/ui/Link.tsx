import React from 'react';
import Button, {IButtonProps} from './form/Button/Button';

export function Link({toRoute, href, url, ...props}: IButtonProps) {
    return (
        <Button
            {...props}
            tag='a'
            color={props.color || 'link'}
            link
            toRoute={toRoute}
            url={url}
            href={href || (!toRoute && !url ? '#' : undefined)}
        />
    );
}
