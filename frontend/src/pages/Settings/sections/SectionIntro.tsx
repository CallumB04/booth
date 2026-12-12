interface SectionIntroProps {
    title: string;
    children: string;
}

// The heading every settings section opens with
const SectionIntro = ({ title, children }: SectionIntroProps) => {
    return (
        <div className="space-y-1">
            <h2 className="text-fg text-h4 type-heading">{title}</h2>
            <p className="text-fg-muted text-small measure">{children}</p>
        </div>
    );
};

export default SectionIntro;
