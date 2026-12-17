import {useCallback, useEffect} from 'react';
import {useController, useForm, useWatch} from 'react-hook-form';
import {LuCheck, LuFilm, LuGamepad2, LuShuffle, LuTvMinimal} from 'react-icons/lu';

import {useBem, useDispatch} from 'application/hooks';
import LoginForm from 'modals/LoginForm';
import {openModal} from 'reducers/dialogs';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';
import {Button, CheckboxField, DropDownField, Form} from 'ui/form';
import {useLazyRandomPartnersQuery, useRandomGenresQuery} from './randomizerApi';
import RandomizerModeSwitcher from './RandomizerModeSwitcher';
import {IRandomizerValues, RANDOM_CATEGORIES, TRandomizerMode} from './randomizer';

const icons = {games: LuGamepad2, shows: LuTvMinimal, movies: LuFilm};

interface IRandomizerFormProps {
    userId?: number,
    isBusy: boolean,
    hasResult: boolean,
    mode: TRandomizerMode,
    onModeChange: (mode: TRandomizerMode) => void,
    onSubmit: (values: IRandomizerValues) => Promise<void>,
}

export default function RandomizerForm({userId, isBusy, hasResult, mode, onModeChange, onSubmit}: IRandomizerFormProps) {
    const bem = useBem('RandomPage');
    const dispatch = useDispatch();
    const form = useForm<IRandomizerValues>({
        defaultValues: {
            games: false,
            shows: false,
            movies: false,
            gameGenreIds: [],
            showGenreIds: [],
            movieGenreIds: [],
            endedOnly: false,
            source: 'plans',
            skipAnimation: false,
            otherUserId: null,
        },
    });
    const {control, register, setValue} = form;
    const {field: source} = useController({control, name: 'source'});
    const values = useWatch({control});
    useEffect(() => {
        setValue('otherUserId', null);
    }, [userId, setValue]);
    const selected = RANDOM_CATEGORIES.filter(category => values[category.id]);
    const {currentData: genres, isError, isFetching, refetch} = useRandomGenresQuery();
    const [getPartners] = useLazyRandomPartnersQuery();
    const loadPartners = useCallback((query: string) => getPartners(query, true).unwrap(), [getPartners]);
    const needsPartner = source.value === 'shared' && !values.otherUserId;

    return (
        <Form methods={form} onSubmit={onSubmit} className={bem.element('form')}>
            <fieldset className={bem.element('group')} disabled={isBusy}>
                <legend>Что выбрать?</legend>
                <div className={bem.element('categories')}>
                    {RANDOM_CATEGORIES.map(({id, label}) => {
                        const Icon = icons[id];
                        return (
                            <label key={id} className={bem.element('category')}>
                                <input type='checkbox' {...register(id)} />
                                <Icon aria-hidden />
                                {label}
                                {values[id] && <LuCheck className={bem.element('check')} aria-hidden />}
                            </label>
                        );
                    })}
                </div>
                {values.shows && (
                    <CheckboxField name='endedOnly' label='Только завершённые сериалы' disabled={isBusy} />
                )}
            </fieldset>

            <div className={bem.element('group')}>
                <span>Источник</span>
                <Select
                    value={source.value}
                    disabled={isBusy}
                    onValueChange={value => {
                        source.onChange(value);
                        setValue('otherUserId', null);
                    }}
                >
                    <SelectTrigger aria-label='Источник'><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value='plans'>Мои планы</SelectItem>
                        <SelectItem value='shared'>Общие планы</SelectItem>
                        <SelectItem value='catalog'>Вся база Interests</SelectItem>
                    </SelectContent>
                </Select>
                {source.value === 'shared' && (
                    <>
                        <DropDownField
                            key={userId ?? 'guest'}
                            name='otherUserId'
                            placeholder='Выберите из подписок'
                            searchPlaceholder='Найти в подписках'
                            loadOptions={loadPartners}
                            disabled={!userId || isBusy}
                            showReset
                            maxHeight={260}
                            label='С кем выбираем'
                        />
                        <p className={bem.element('hint')}>Только то, что вы оба добавили в планы.</p>
                    </>
                )}
                {source.value === 'catalog' && <p className={bem.element('hint')}>Только то, что вы ещё не смотрели или не проходили.</p>}
            </div>

            {selected.length > 0 && (
                <fieldset className={bem.element('group')} disabled={isBusy}>
                    {genres ? (
                        <>
                            {selected.map(category => (
                                <DropDownField
                                    key={category.id}
                                    name={category.genreField}
                                    label={category.genreLabel}
                                    items={genres[category.id]}
                                    placeholder={genres[category.id].length ? 'Все жанры' : 'Жанров пока нет'}
                                    searchPlaceholder='Найти жанр'
                                    maxHeight={260}
                                    disabled={isBusy || !genres[category.id].length}
                                    multiple
                                    searchable
                                    showReset
                                />
                            ))}
                            {selected.some(({genreField}) => values[genreField]?.length > 1) && (
                                <p className={bem.element('hint')}>Достаточно совпадения хотя бы с одним жанром.</p>
                            )}
                        </>
                    ) : !isFetching && (isError || genres === null) ? (
                        <>
                            <p className={bem.element('hint')} role='status'>Не удалось загрузить жанры.</p>
                            <Button type='button' color='secondary' onClick={() => void refetch()}>Повторить</Button>
                        </>
                    ) : <p className={bem.element('hint')} role='status'>Загрузка жанров…</p>}
                </fieldset>
            )}

            <RandomizerModeSwitcher
                mode={mode}
                onChange={onModeChange}
                disabled={isBusy}
                skip={values.skipAnimation}
                onSkipChange={skip => setValue('skipAnimation', skip)}
            />
            {userId ? (
                <Button type='submit' disabled={isBusy || needsPartner || !selected.length} className={bem.element('spin')}>
                    <LuShuffle aria-hidden />
                    {isBusy ? 'Выбираем…' : hasResult ? 'Выбрать ещё раз' : 'Выбрать случайно'}
                </Button>
            ) : (
                <Button type='button' className={bem.element('spin')} onClick={() => dispatch(openModal(LoginForm))}>
                    Войти и выбрать
                </Button>
            )}
        </Form>
    );
}
