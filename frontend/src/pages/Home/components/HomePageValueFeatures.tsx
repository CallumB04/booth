import { cn } from "../../../util/cn";

interface HomePageValueFeaturesProps {
    className?: string;
}

const statements = [
    {
        phrase: "any input",
        description:
            "a paragraph, a meeting transcript, a message to the booth bot, or a back and forth chat. all of them turn into structured tickets.",
    },
    {
        phrase: "auto-assigned",
        description:
            "every new ticket gets categorised, prioritised, and assigned to whoever it fits best. uncertain decisions go to an approval queue for manual assignment.",
    },
    {
        phrase: "always learning",
        description:
            "every conversation, ticket and integration becomes part of your company's knowledge base. the longer you use booth, the smarter it gets.",
    },
];

// Three statements as a ruled list: the phrase in the left margin, what it
// means beside it
const HomePageValueFeatures = ({ className }: HomePageValueFeaturesProps) => {
    return (
        <div className={className}>
            <h2 className="sr-only">why booth</h2>
            <dl>
                {statements.map((statement, index) => (
                    <div
                        key={statement.phrase}
                        className={cn(
                            "grid grid-cols-1 gap-x-8 gap-y-1 py-7 lg:grid-cols-12 lg:items-baseline lg:py-9",
                            index > 0 && "border-hairline border-t"
                        )}
                    >
                        <dt className="text-forest-text text-h4 type-heading lg:col-span-4">
                            {statement.phrase}
                        </dt>
                        <dd className="text-fg-muted text-lead measure text-pretty lg:col-span-7 lg:col-start-6">
                            {statement.description}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
};

export default HomePageValueFeatures;
