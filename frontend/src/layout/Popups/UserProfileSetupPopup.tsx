import { useState } from "react";
import Button from "../../components/Button/Button";
import Dropdown from "../../components/Dropdown/Dropdown";
import Input from "../../components/Input/Input";
import Popup from "../../components/Popup/Popup";
import PopupButtonsContainer from "../../components/Popup/PopupButtonsContainer";
import { ALL_COUNTRIES } from "../../constants/countries";
import { updateUserProfile } from "../../api/profiles";
import useToast from "../../components/Toast/useToast";

interface UserProfileSetupPopupProps {
    closePopup: () => void;
}

const UserProfileSetupPopup = ({ closePopup }: UserProfileSetupPopupProps) => {
    const { toast } = useToast();

    // input element values
    const [firstName, setFirstName] = useState<string>("");
    const [lastName, setLastName] = useState<string>("");
    const [country, setCountry] = useState<string>("");

    // is user profile update request currently loading
    const [isSaving, setIsSaving] = useState<boolean>(false);

    const handleSave = async () => {
        try {
            setIsSaving(true);

            const newProfile = await updateUserProfile({
                first_name: firstName,
                last_name: lastName,
                country: country,
            });

            if (newProfile.first_name) {
                closePopup();
            }
        } catch {
            toast({
                title: "couldn't save your profile",
                description:
                    "nothing was changed. check your connection and save again.",
                tone: "danger",
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Popup
            title="set up your profile"
            description="your name is how teammates see who asked for what"
            closePopup={closePopup}
            preventClose
        >
            {/* Form */}
            <div className="w-md max-w-full space-y-4">
                <Input
                    className="w-full"
                    label="first name"
                    autoFocus
                    autoComplete="given-name"
                    onChange={(val) => setFirstName(val)}
                />
                <Input
                    className="w-full"
                    label="last name (optional)"
                    autoComplete="family-name"
                    onChange={(val) => setLastName(val)}
                />
                <Dropdown
                    className="w-full"
                    label="country (optional)"
                    options={ALL_COUNTRIES}
                    placeholder="choose a country"
                    onChange={(val) => setCountry(val)}
                />
            </div>
            <PopupButtonsContainer>
                <Button
                    variant="primary"
                    className="w-full"
                    disabled={firstName.trim().length < 1}
                    loading={isSaving}
                    onClick={handleSave}
                >
                    save profile
                </Button>
            </PopupButtonsContainer>
        </Popup>
    );
};

export default UserProfileSetupPopup;
