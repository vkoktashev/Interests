import arrowDown from './common/arrow_down_24x24.svg?raw';
import arrowLeft from './common/arrow_left_24x24.svg?raw';
import circleCross from './common/circle_cross_16x16.svg?raw';
import crossLarge from './common/cross_12x12.svg?raw';
import crossSmall from './common/cross_8x8.svg?raw';
import defaultIcon from './common/default_24x24.svg?raw';
import doubleArrowLeft from './common/double_arrow_left.svg?raw';
import error from './common/error_24x24.svg?raw';
import info from './common/info_24x24.svg?raw';
import loadingThick from './common/loading_icon_thick.svg?raw';
import loadingPurple from './common/loading_purple.svg?raw';
import search from './common/search.svg?raw';
import success from './common/success_24x24.svg?raw';
import warning from './common/warning_24x24.svg?raw';
import tmdbLogo from './tmdb-logo.svg?raw';

const icons = new Map<string, string>([
    ['arrow_down_24x24', arrowDown],
    ['arrow_left_24x24', arrowLeft],
    ['circle_cross_16x16', circleCross],
    ['cross_8x8', crossSmall],
    ['cross_12x12', crossLarge],
    ['default_24x24', defaultIcon],
    ['double_arrow_left', doubleArrowLeft],
    ['error_24x24', error],
    ['info_24x24', info],
    ['loading_icon_thick', loadingThick],
    ['loading_purple', loadingPurple],
    ['search', search],
    ['success_24x24', success],
    ['tmdbLogo', tmdbLogo],
    ['warning_24x24', warning],
]);

export default icons;
