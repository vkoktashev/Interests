import React from 'react';
import {useBem} from 'application/hooks';
import Icon from 'ui/Icon';
import './Pagination.scss';

interface IPaginationProps {
    list: {page: number, pageSize: number, total: number,},
    onChange: (page: number) => void,
    aroundCount?: number,
    showSteps?: boolean,
    showEdgeSteps?: boolean,
    className?: string,
}

export default function Pagination({
    list, onChange, aroundCount = 3, showSteps, showEdgeSteps, className,
}: IPaginationProps) {
    const bem = useBem('PaginationButtonView');
    const totalPages = Math.ceil(list.total / list.pageSize);
    if (!list.page || !list.pageSize || totalPages < 2) {
        return null;
    }

    const page = Math.min(Math.max(1, list.page), totalPages);
    const first = Math.max(2, page - aroundCount + 1);
    const last = Math.min(totalPages - 1, page + aroundCount - 1);
    const pages = [1, ...Array.from({length: Math.max(0, last - first + 1)}, (_, index) => first + index), totalPages];

    const step = (target: number, label: string, icon: string, disabled: boolean, rotate = false) => (
        <li className={bem.element('page', {hasIcon: true,
            disabled})}
        >
            <button
                type='button'
                className={bem.element('page-button', {hasIcon: true})}
                aria-label={label}
                disabled={disabled}
                onClick={() => onChange(target)}
            >
                <Icon
                    className={bem.element('page-icon', {rotate})}
                    name={icon}
                />
            </button>
        </li>
    );

    return (
        <nav aria-label={__('Пагинация')}>
            <ul className={bem(bem.block({size: 'md'}), className)}>
                {showEdgeSteps && step(1, __('Первая страница'), 'double_arrow_left', page === 1)}
                {showSteps && step(page - 1, __('Предыдущая страница'), 'arrow_left_24x24', page === 1)}
                {pages.map((item, index) => {
                    const previous = pages[index - 1];
                    const gap = previous && item - previous > 1 ? Math.floor((item + previous) / 2) : null;
                    return (
                        <React.Fragment key={item}>
                            {gap && (
                                <li className={bem.element('page')}>
                                    <button
                                        type='button'
                                        className={bem.element('page-button')}
                                        aria-label={__('Страница') + ' ' + gap}
                                        onClick={() => onChange(gap)}
                                    >
                                        …
                                    </button>
                                </li>
                            )}
                            <li className={bem.element('page', {active: item === page})}>
                                <button
                                    type='button'
                                    className={bem.element('page-button')}
                                    aria-current={item === page ? 'page' : undefined}
                                    onClick={() => onChange(item)}
                                >
                                    {item}
                                </button>
                            </li>
                        </React.Fragment>
                    );
                })}
                {showSteps && step(page + 1, __('Следующая страница'), 'arrow_left_24x24', page === totalPages, true)}
                {showEdgeSteps && step(totalPages, __('Последняя страница'), 'double_arrow_left', page === totalPages, true)}
            </ul>
        </nav>
    );
}
