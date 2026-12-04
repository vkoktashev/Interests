import {FaEye, FaEyeSlash, FaRegStar, FaStar} from 'react-icons/fa';
import Rating from 'react-rating';

import './rating.scss';

interface IRatingBlockProps {
    initialRating?: number,
    readonly?: boolean,
    disabled?: boolean,
    onChange?: (value: number) => void,
    className?: string,
    withEye?: boolean,
}

const ratings = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function RatingBlock({initialRating, readonly, disabled, onChange, className, withEye}: IRatingBlockProps) {
    const emptySymbols = ratings.map(value => <FaRegStar key={value} title={String(value)} />);
    const fullSymbols = ratings.map(value => <FaStar key={value} title={String(value)} />);
    if (withEye) {
        emptySymbols.unshift(<FaEyeSlash key='watched' />);
        fullSymbols.unshift(<FaEye key='watched' />);
    }

    return (
        <Rating
            start={withEye ? -1 : 0}
            stop={10}
            emptySymbol={emptySymbols}
            fullSymbol={fullSymbols}
            initialRating={initialRating}
            readonly={readonly || disabled}
            onClick={value => onChange?.(value === initialRating ? 0 : value)}
            className={[className, disabled && 'rating-block_disabled'].filter(Boolean).join(' ')}
            quiet
        />
    );
}
