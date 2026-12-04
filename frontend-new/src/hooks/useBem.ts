import {useMemo} from 'react';

type TModifiers = string | Record<string, unknown> | null;

function withModifiers(entity: string, modifiers?: TModifiers): string {
    if (typeof modifiers === 'string') {
        return modifiers ? entity + ' ' + entity + '_' + modifiers : entity;
    }
    const names = [entity];
    Object.entries(modifiers || {}).forEach(([name, value]) => {
        if (value) {
            names.push(entity + '_' + name + (value === true ? '' : '_' + String(value)));
        }
    });
    return names.join(' ');
}

export default function useBem(name: string) {
    return useMemo(() => Object.assign(
        (...classes: unknown[]) => classes.filter(Boolean).join(' '),
        {
            block: (modifiers?: TModifiers) => withModifiers(name, modifiers),
            element: (element: string, modifiers?: TModifiers) => withModifiers(name + '__' + element, modifiers),
        },
    ), [name]);
}
