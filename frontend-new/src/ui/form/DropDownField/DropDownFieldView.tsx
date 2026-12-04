import React, {useCallback, useRef} from 'react';
import {useBem} from 'application/hooks';
import Icon from 'ui/Icon';
import DropDown from 'ui/DropDown/DropDown';
import type {IOption} from './DropDownField';
import '../DropDownFieldItem/DropDownFieldItemView.scss';
import './DropDownFieldView.scss';

interface ISelectViewProps<T extends string | number> {
    id: string,
    inputRef?: (input: HTMLElement | null) => void,
    label?: React.ReactNode,
    className?: string,
    size?: string,
    disabled?: boolean,
    errors?: string[],
    items: IOption<T>[],
    multiple?: boolean,
    opened: boolean,
    selectedIds: T[],
    selectedLabels: string[],
    searchable: boolean,
    searchValue: string,
    placeholder?: string,
    searchPlaceholder?: string,
    showReset?: boolean,
    showEllipses?: boolean,
    maxHeight?: number,
    status?: string,
    onSearch: (query: string) => void,
    onOpen: () => void,
    onClose: () => void,
    onReset: () => void,
    onSelect: (item: IOption<T>) => void,
}

export default function DropDownFieldView<T extends string | number>(props: ISelectViewProps<T>) {
    const bem = useBem('AppDropDownFieldView');
    const itemBem = useBem('AppDropDownItemView');
    const triggerRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const focusPanel = useCallback((visible: boolean) => {
        if (visible) {
            requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('input, [data-option]')?.focus());
        }
    }, []);
    const menuWidth = triggerRef.current?.getBoundingClientRect().width || 0;
    const hasReset = props.showReset && props.selectedIds.length > 0;
    const label = props.showEllipses || props.selectedLabels.length <= 1
        ? props.selectedLabels.join(', ')
        : __('Выбрано') + ' (' + props.selectedLabels.length + ')';

    const handleMenuKey = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            props.onClose();
            triggerRef.current?.focus();
            return;
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
            return;
        }
        const options = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('[data-option]') || []);
        if (!options.length) {
            return;
        }
        const current = options.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'ArrowDown' ? current + 1 : (current < 0 ? options.length - 1 : current - 1);
        event.preventDefault();
        options[(next + options.length) % options.length].focus();
    };

    const renderList = () => (
        <div
            ref={panelRef}
            id={props.id + '-options'}
            className={bem.element('drop-down')}
            style={{
                '--width': menuWidth + 'px',
                '--maxHeight': props.maxHeight ? props.maxHeight + 'px' : undefined,
            } as React.CSSProperties}
        >
            {props.searchable && (
                <div className={bem.element('search', {size: props.size})}>
                    <Icon
                        name='search'
                        className={bem.element('search-icon')}
                    />
                    <input
                        className={bem.element('search-input')}
                        aria-label={props.searchPlaceholder || __('Поиск')}
                        placeholder={props.searchPlaceholder}
                        value={props.searchValue}
                        onChange={event => props.onSearch(event.target.value)}
                        onKeyDown={handleMenuKey}
                    />
                </div>
            )}
            <div className={bem.element('drop-down-list')}>
                {props.status && (
                    <div
                        className={itemBem.element('option')}
                        role='status'
                    >
                        {props.status}
                    </div>
                )}
                {props.items.map(item => {
                    const selected = props.selectedIds.includes(item.id);
                    return (
                        <button
                            key={item.id}
                            type='button'
                            data-option
                            aria-pressed={selected}
                            className={itemBem.element('option', {
                                select: selected,
                                size: props.size,
                            })}
                            onKeyDown={handleMenuKey}
                            onClick={() => {
                                props.onSelect(item);
                                if (!props.multiple) {
                                    triggerRef.current?.focus();
                                }
                            }}
                        >
                            {props.multiple && (
                                <span
                                    className={itemBem.element('check')}
                                    aria-hidden='true'
                                >
                                    {selected ? '✓' : ''}
                                </span>
                            )}
                            <span className={itemBem.element('label')}>{item.label}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );

    return (
        <DropDown
            content={renderList}
            visible={props.opened}
            onVisibleChange={focusPanel}
            onClose={props.onClose}
            className={bem.element('wrapper')}
        >
            <div>
                <div className={bem(bem.block({
                    size: props.size,
                    opened: props.opened,
                    'is-invalid': Boolean(props.errors?.length),
                    disabled: props.disabled,
                }), props.className)}
                >
                    <button
                        id={props.id}
                        type='button'
                        disabled={props.disabled}
                        className={bem.element('selected-items', {reset: hasReset})}
                        ref={node => {
                            triggerRef.current = node;
                            props.inputRef?.(node);
                        }}
                        aria-expanded={props.opened}
                        aria-controls={props.opened ? props.id + '-options' : undefined}
                        aria-label={typeof props.label === 'string' ? props.label + (label ? ', ' + label : '') : undefined}
                        onClick={props.opened ? props.onClose : props.onOpen}
                        onKeyDown={event => {
                            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                                event.preventDefault();
                                if (props.opened) {
                                    focusPanel(true);
                                } else {
                                    props.onOpen();
                                }
                            } else if (event.key === 'Escape' && props.opened) {
                                event.stopPropagation();
                                props.onClose();
                            }
                        }}
                    >
                        {!label && props.placeholder && <span className={bem.element('placeholder')}>{props.placeholder}</span>}
                        <span className={bem.element('selected-items-text')}>{label}</span>
                        <Icon
                            name='arrow_down_24x24'
                            className={bem.element('icon-chevron')}
                            tabIndex={-1}
                        />
                    </button>
                    {hasReset && (
                        <button
                            className={bem.element('icon-close')}
                            type='button'
                            disabled={props.disabled}
                            aria-label={__('Сбросить')}
                            onClick={props.onReset}
                        >
                            <Icon
                                name='cross_8x8'
                                tabIndex={-1}
                            />
                        </button>
                    )}
                </div>
            </div>
        </DropDown>
    );
}
