interface OrganisationDropdownIconProps {
    name: string;
}

const OrganisationDropdownIcon = ({ name }: OrganisationDropdownIconProps) => {
    return (
        <span className="bg-mint text-forest-text rounded-control text-small flex size-7 shrink-0 items-center justify-center font-medium lowercase select-none">
            {name.trim()[0] ?? "?"}
        </span>
    );
};

export default OrganisationDropdownIcon;
