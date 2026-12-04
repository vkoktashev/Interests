import {useMemo} from 'react';
import {DropDownField} from 'ui/form';
import {useBem} from 'application/hooks';
import CheckboxFieldView from '../../ui/form/CheckboxField/CheckboxFieldView';
import SearchFiltersPanel from './SearchFiltersPanel';
import {GAME_TYPE_OPTIONS, IGamePlatform, PC_PLATFORM_ID, TGameTypeId} from './views/searchTypes';

interface IGameFiltersProps {
	platforms: IGamePlatform[];
	selectedPlatformIds: number[];
	selectedTypeIds: number[];
	onPlatformChange: (platformIds: number[]) => void;
	onTypeChange: (gameTypeId: TGameTypeId, isSelected: boolean) => void;
}

function GameFilters({
	platforms,
	selectedPlatformIds,
	selectedTypeIds,
	onPlatformChange,
	onTypeChange,
}: IGameFiltersProps) {
	const bem = useBem('search-filters');
	const selectedTypeIdSet = useMemo(() => new Set(selectedTypeIds), [selectedTypeIds]);
	const platformItems = useMemo(() => platforms.map(platform => ({
		id: platform.id,
		label: platform.id === PC_PLATFORM_ID ? 'PC' : platform.name,
	})), [platforms]);

	return (
		<SearchFiltersPanel count={`Типов: ${selectedTypeIds.length} · платформ: ${selectedPlatformIds.length}`}>
			<div className={bem.element('section')}>
				<div className={bem.element('title')}>Типы игр</div>
				<div className={bem.element('options')}>
					{GAME_TYPE_OPTIONS.map(gameType => (
						<CheckboxFieldView
							className={bem.element('option')}
							inputProps={{
								type: 'checkbox',
								checked: selectedTypeIdSet.has(gameType.id),
								onChange: event => onTypeChange(gameType.id, event.target.checked),
							}}
							key={gameType.id}
							label={gameType.label}
							size='sm'
						/>
					))}
				</div>
			</div>
			<div className={bem.element('section')}>
				<div className={bem.element('title')}>Платформы</div>
				<DropDownField
					name='platformIds'
					searchable
					fieldLayoutClassName={bem.element('platforms')}
					items={platformItems}
					maxHeight={320}
					multiple
					onClose={selectedIds => onPlatformChange(selectedIds.map(Number))}
					placeholder='Выберите платформы'
					searchPlaceholder='Найти платформу'
					showEllipses
					size='sm'
				/>
			</div>
		</SearchFiltersPanel>
	);
}

export default GameFilters;
