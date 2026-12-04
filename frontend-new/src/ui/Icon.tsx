import React from 'react';
import {useBem} from '@steroidsjs/core/hooks';
import icons from 'icons';
import './Icon.scss';

interface IIconProps {
    name?: string,
    title?: string,
    className?: string,
    style?: React.CSSProperties,
    tabIndex?: number,
    dataIcon?: string,
    'aria-label'?: string,
    onClick?: React.MouseEventHandler<HTMLButtonElement>,
}

function getActionLabel(name: string): string {
    switch (name) {
        case 'cross_8x8':
            return __('Очистить');
        case 'cross_12x12':
        case 'circle_cross_16x16':
            return __('Закрыть');
        default:
            return name;
    }
}

export default function Icon({
    name, title, className, style, tabIndex, dataIcon, 'aria-label': ariaLabel, onClick,
}: IIconProps) {
    const bem = useBem('IconView');
    if (!name) {
        return null;
    }

    // The catalog contains only SVGs bundled with the application.
    const svg = icons.get(name) || icons.get('default_24x24');
    const label = ariaLabel || title;
    const props = {
        className: bem(bem.block({action: !!onClick}), className),
        style,
        title,
        'data-icon': dataIcon,
        dangerouslySetInnerHTML: {__html: svg},
    };

    if (onClick) {
        return (
            <button
                {...props}
                type='button'
                aria-label={label || getActionLabel(name)}
                tabIndex={tabIndex}
                onClick={onClick}
            />
        );
    }

    return (
        <span
            {...props}
            role={label ? 'img' : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
        />
    );
}
