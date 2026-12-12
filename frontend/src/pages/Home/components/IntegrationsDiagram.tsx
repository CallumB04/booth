import { useId } from "react";
import BoothMark from "../../../components/BoothMark/BoothMark";

interface IntegrationsDiagramProps {
    className?: string;
    variant: "wide" | "horizontal" | "vertical";
}

const TITLE =
    "slack, teams, discord, granola and notion feed booth, which sends tickets to jira, linear and github";

const INPUTS = ["slack", "teams", "discord", "granola", "notion"];
const OUTPUTS = ["jira", "linear", "github"];

const CHIP_HEIGHT = 36;

type Chip = { label: string; x: number; y: number; width: number };

interface ChipProps {
    chip: Chip;
    radius: number; // 12 on the paper side, 4 on the ink side
}

// A tool's name in a box. Paper chips and ink chips share the geometry and
// take their colours from the scope they are drawn in.
const DiagramChip = ({ chip, radius }: ChipProps) => {
    return (
        <g>
            <rect
                x={chip.x + 0.5}
                y={chip.y + 0.5}
                width={chip.width - 1}
                height={CHIP_HEIGHT - 1}
                rx={radius}
                fill="var(--surface)"
                stroke="var(--hairline-strong)"
            />
            <text
                x={chip.x + chip.width / 2}
                y={chip.y + CHIP_HEIGHT / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={13}
                fill="var(--fg)"
            >
                {chip.label}
            </text>
        </g>
    );
};

interface TileProps {
    x: number;
    y: number;
    size: number;
    patternId: string;
}

// booth itself: an ink tile with the hairline grid, the mark and the wordmark
const BoothTile = ({ x, y, size, patternId }: TileProps) => {
    const centre = x + size / 2;

    return (
        <g>
            <rect
                x={x + 0.5}
                y={y + 0.5}
                width={size - 1}
                height={size - 1}
                rx={4}
                fill="var(--surface)"
            />
            <rect
                x={x + 0.5}
                y={y + 0.5}
                width={size - 1}
                height={size - 1}
                rx={4}
                fill={`url(#${patternId})`}
                stroke="var(--hairline-strong)"
            />
            <g transform={`translate(${centre - 15} ${y + size / 2 - 29})`}>
                <BoothMark size={30} className="text-brand" />
            </g>
            <text
                x={centre}
                y={y + size / 2 + 20}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={16}
                fontWeight={600}
                letterSpacing="-0.02em"
                fill="var(--fg)"
                style={{ fontVariationSettings: '"wdth" 90' }}
            >
                booth
            </text>
        </g>
    );
};

// Where everything meets the tile
const Junction = ({ x, y }: { x: number; y: number }) => (
    <circle
        cx={x}
        cy={y}
        r={2.5}
        fill="var(--brand)"
        stroke="var(--paper)"
        strokeWidth={3}
        paintOrder="stroke"
    />
);

// How booth sits between the tools a team already has: what people ask in on
// the left (paper), where the tickets go on the right (ink). No arrowheads,
// the reading direction does that work, and nothing moves.
const IntegrationsDiagram = ({
    className,
    variant,
}: IntegrationsDiagramProps) => {
    const id = useId();
    const titleId = `${id}-title`;
    const patternId = `${id}-grid`;

    const grid = (
        <defs>
            <pattern
                id={patternId}
                width={16}
                height={16}
                patternUnits="userSpaceOnUse"
            >
                <path
                    d="M16 0.5H0.5V16"
                    fill="none"
                    stroke="var(--grid-line)"
                />
            </pattern>
        </defs>
    );

    if (variant === "vertical") {
        // 320 wide. Inputs in two columns, their lines join above the tile,
        // then three outputs fan out underneath.
        const inputs: Chip[] = INPUTS.map((label, index) => ({
            label,
            x: index % 2 === 0 ? 0 : 172,
            y: Math.floor(index / 2) * 48,
            width: 148,
        }));
        const outputs: Chip[] = OUTPUTS.map((label, index) => ({
            label,
            x: index * 112,
            y: 374,
            width: 96,
        }));

        return (
            <svg
                className={className}
                viewBox="0 0 320 410"
                width="100%"
                role="img"
                aria-labelledby={titleId}
            >
                <title id={titleId}>{TITLE}</title>
                {grid}

                <g fill="none" stroke="var(--hairline-strong)">
                    {/* in: each column runs down behind its chips, then both
                        bend into the one line that enters the tile */}
                    <path d="M74 18V146Q74 158 86 158H148Q160 158 160 170V198" />
                    <path d="M246 18V146Q246 158 234 158H172Q160 158 160 170V198" />
                    {/* out */}
                    <path d="M160 310V374" />
                    <path d="M160 310V330Q160 342 148 342H60Q48 342 48 354V374" />
                    <path d="M160 310V330Q160 342 172 342H260Q272 342 272 354V374" />
                </g>

                {inputs.map((chip) => (
                    <DiagramChip key={chip.label} chip={chip} radius={12} />
                ))}

                <g className="surface-ink">
                    <BoothTile
                        x={104}
                        y={198}
                        size={112}
                        patternId={patternId}
                    />
                    {outputs.map((chip) => (
                        <DiagramChip key={chip.label} chip={chip} radius={4} />
                    ))}
                </g>

                <Junction x={160} y={198} />
                <Junction x={160} y={310} />
            </svg>
        );
    }

    // 760 wide, or 1152 (the page column) so it draws 1:1 on large screens.
    // Five inputs converge on the tile's left edge, three outputs fan out
    // from its right.
    const width = variant === "wide" ? 1152 : 760;
    const chipWidth = 132;
    const tile = 120;
    const tileX = (width - tile) / 2;
    const outX = width - chipWidth;

    const inputs: Chip[] = INPUTS.map((label, index) => ({
        label,
        x: 0,
        y: 14 + index * 59,
        width: chipWidth,
    }));
    const outputs: Chip[] = OUTPUTS.map((label, index) => ({
        label,
        x: outX,
        y: 73 + index * 59,
        width: chipWidth,
    }));

    const middle = (chip: Chip) => chip.y + CHIP_HEIGHT / 2;
    const inBend = (chipWidth + tileX) / 2;
    const outBend = (tileX + tile + outX) / 2;

    return (
        <svg
            className={className}
            viewBox={`0 0 ${width} 300`}
            width="100%"
            role="img"
            aria-labelledby={titleId}
        >
            <title id={titleId}>{TITLE}</title>
            {grid}

            <g fill="none" stroke="var(--hairline-strong)">
                {inputs.map((chip) => (
                    <path
                        key={chip.label}
                        d={`M${chipWidth} ${middle(chip)}C${inBend} ${middle(chip)} ${inBend} 150 ${tileX} 150`}
                    />
                ))}
                {outputs.map((chip) => (
                    <path
                        key={chip.label}
                        d={`M${tileX + tile} 150C${outBend} 150 ${outBend} ${middle(chip)} ${outX} ${middle(chip)}`}
                    />
                ))}
            </g>

            {inputs.map((chip) => (
                <DiagramChip key={chip.label} chip={chip} radius={12} />
            ))}

            <g className="surface-ink">
                <BoothTile x={tileX} y={90} size={tile} patternId={patternId} />
                {outputs.map((chip) => (
                    <DiagramChip key={chip.label} chip={chip} radius={4} />
                ))}
            </g>

            <Junction x={tileX} y={150} />
            <Junction x={tileX + tile} y={150} />
        </svg>
    );
};

export default IntegrationsDiagram;
