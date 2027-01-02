import {LuStar} from 'react-icons/lu';

import {useBem} from 'application/hooks';
import './rating-star.scss';

export default function RatingStar({filled = true}: {filled?: boolean}) {
    const bem = useBem('rating-star');
    return <LuStar className={bem.block({filled})} aria-hidden />;
}
