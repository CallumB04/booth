interface BoothMarkProps {
    className?: string;
    size?: number;
}

// The booth mark: a ticket stub. One notch bitten from the left edge (the
// perforation) and one short slot (the line of text it came from). Single
// colour, takes currentColor. public/favicon.svg uses the same path.
const BoothMark = ({ className, size = 20 }: BoothMarkProps) => {
    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <path
                fillRule="evenodd"
                d="M5 5h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1a3 3 0 0 0 0-6V8a3 3 0 0 1 3-3Zm5 4a1 1 0 0 0 0 2h6a1 1 0 0 0 0-2h-6Z"
            />
        </svg>
    );
};

export default BoothMark;
