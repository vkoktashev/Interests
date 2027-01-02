import React, {useEffect, useState} from 'react';
import Field, {IFieldBinding, IFieldProps} from '../Field';
import DropDownFieldView from './DropDownFieldView';

type TOptionId = string | number;

export interface IOption<T extends TOptionId> {
    id: T,
    label: string | number,
}

interface ISelectProps<T extends TOptionId> {
    items?: IOption<T>[],
    loadOptions?: (query: string) => Promise<IOption<T>[]>,
    placeholder?: string,
    searchPlaceholder?: string,
    searchable?: boolean,
    showReset?: boolean,
    showEllipses?: boolean,
    maxHeight?: number,
    onClose?: (selectedIds: T[]) => void,
}

type TDropDownFieldProps<T extends TOptionId> = ISelectProps<T> & (
    (IFieldProps<T | null> & {multiple?: false,})
    | (IFieldProps<T[]> & {multiple: true,})
);

function Select<T extends TOptionId>({
    field,
    items = [],
    loadOptions,
    multiple,
    onClose,
    onSelect,
    ...props
}: ISelectProps<T> & {
    field: IFieldBinding<T | T[] | null>,
    multiple?: boolean,
    onSelect: (ids: T[]) => void,
    className?: string,
    disabled?: boolean,
    size?: string,
    label?: React.ReactNode,
}) {
    const [opened, setOpened] = useState(false);
    const [query, setQuery] = useState('');
    const [remoteItems, setRemoteItems] = useState<IOption<T>[]>([]);
    const [selectedRemote, setSelectedRemote] = useState<IOption<T> | null>(null);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const selectedIds = Array.isArray(field.value) ? field.value : (field.value == null ? [] : [field.value]);
    const options = loadOptions ? remoteItems : items;
    const visibleItems = props.searchable && !loadOptions
        ? options.filter(item => String(item.label).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
        : options;
    const selectedItems = selectedIds.map(id => options.find(item => item.id === id)
        || (selectedRemote?.id === id ? selectedRemote : null)).filter(Boolean);

    useEffect(() => {
        if (!loadOptions || !opened || props.disabled) {
            return undefined;
        }
        let active = true;
        setLoading(true);
        setLoadError(false);
        setRemoteItems([]);
        const timer = setTimeout(() => {
            loadOptions(query.trim()).then(result => {
                if (active) {
                    setRemoteItems(result);
                }
            }).catch(() => {
                if (active) {
                    setLoadError(true);
                }
            }).finally(() => {
                if (active) {
                    setLoading(false);
                }
            });
        }, query ? 250 : 0);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [loadOptions, opened, props.disabled, query]);

    const close = (ids = selectedIds) => {
        if (opened) {
            setOpened(false);
            field.onBlur?.();
            onClose?.(ids);
        }
    };

    return (
        <DropDownFieldView
            {...props}
            id={field.id}
            inputRef={field.inputRef}
            errors={field.errors}
            items={visibleItems}
            multiple={multiple}
            opened={opened && !props.disabled}
            selectedIds={selectedIds}
            selectedLabels={selectedItems.map(item => String(item.label))}
            searchable={props.searchable || !!loadOptions}
            searchValue={query}
            status={loadError ? __('Не удалось загрузить варианты') : (loading ? __('Загрузка…') : undefined)}
            onSearch={setQuery}
            onOpen={() => {
                setQuery('');
                setOpened(true);
            }}
            onClose={() => close()}
            onReset={() => {
                setSelectedRemote(null);
                onSelect([]);
            }}
            onSelect={(item) => {
                const ids = multiple
                    ? (selectedIds.includes(item.id) ? selectedIds.filter(id => id !== item.id) : [...selectedIds, item.id])
                    : [item.id];
                if (loadOptions) {
                    setSelectedRemote(item);
                }
                onSelect(ids);
                if (!multiple) {
                    close(ids);
                }
            }}
        />
    );
}

export default function DropDownField<T extends TOptionId>(props: TDropDownFieldProps<T>) {
    if (props.multiple === true) {
        return (
            <Field<T[]>
                {...props}
                emptyValue={[]}
            >
                {field => (
                    <Select
                        {...props}
                        field={field}
                        onSelect={field.onChange}
                    />
                )}
            </Field>
        );
    }

    return (
        <Field<T | null>
            {...props}
            emptyValue={null}
        >
            {field => (
                <Select
                    {...props}
                    field={field}
                    onSelect={ids => field.onChange(ids[0] ?? null)}
                />
            )}
        </Field>
    );
}
