import { useOrganisation } from "../../contexts/OrganisationContext";

// The active organisation's id, or "" while there is none. Every org-scoped
// query is disabled on "", so nothing is fetched before there is an org.
const useOrgId = (): string => useOrganisation().activeOrganisation?.id ?? "";

export default useOrgId;
