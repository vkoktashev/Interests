import React, {useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import afterMenuExit from './afterMenuExit';

interface IDropDownProps {
    visible: boolean,
    onClose: () => void,
    onVisibleChange: (visible: boolean) => void,
    content: () => React.ReactNode,
    children: React.ReactNode,
    className?: string,
}

export default function DropDown({visible, onClose, onVisibleChange, content, children, className}: IDropDownProps) {
    const anchor = useRef<HTMLDivElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const callbacks = useRef({
        onClose,
        onVisibleChange,
    });
    callbacks.current = {
        onClose,
        onVisibleChange,
    };
    const [position, setPosition] = useState<{left: number, top: number, above: boolean,} | null>(null);

    useLayoutEffect(() => {
        if (!visible) {
            return afterMenuExit(menu.current, () => setPosition(null));
        }

        const anchorElement = anchor.current;
        const menuElement = menu.current;
        if (!anchorElement || !menuElement) {
            return undefined;
        }

        const update = () => {
            const trigger = anchorElement.getBoundingClientRect();
            const panel = menuElement.getBoundingClientRect();
            const padding = 12;
            const gap = 8;
            const viewportWidth = document.documentElement.clientWidth;
            const viewportHeight = window.innerHeight;
            const bottom = viewportHeight - trigger.bottom;
            const above = bottom < panel.height + gap && trigger.top > bottom;
            const top = above ? trigger.top - panel.height - gap : trigger.bottom + gap;
            const next = {
                above,
                left: Math.max(padding, Math.min(trigger.left, viewportWidth - panel.width - padding)),
                top: Math.max(padding, Math.min(top, viewportHeight - panel.height - padding)),
            };
            setPosition(previous => previous?.left === next.left && previous.top === next.top && previous.above === above ? previous : next);
        };

        const onOutside = (event: PointerEvent) => {
            const target = event.target as Node;
            if (!anchorElement.contains(target) && !menuElement.contains(target)) {
                callbacks.current.onClose();
            }
        };

        update();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
        observer?.observe(anchorElement);
        observer?.observe(menuElement);
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        document.addEventListener('pointerdown', onOutside);
        callbacks.current.onVisibleChange(true);

        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
            document.removeEventListener('pointerdown', onOutside);
        };
    }, [visible]);

    return (
        <div ref={anchor}>
            {children}
            {(visible || position) && createPortal(
                <div
                    ref={menu}
                    data-state={visible ? 'open' : 'closed'}
                    data-side={position?.above ? 'top' : 'bottom'}
                    inert={!visible}
                    className={className}
                    style={{
                        position: 'fixed',
                        zIndex: 10001,
                        left: position?.left,
                        top: position?.top,
                        visibility: position ? undefined : 'hidden',
                    }}
                >
                    {content()}
                </div>,
                anchor.current?.closest('[aria-modal="true"]') || document.body,
            )}
        </div>
    );
}
