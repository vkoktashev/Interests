import { BsNintendoSwitch } from "react-icons/bs";
import { FaSteam, FaPlaystation, FaXbox, FaAppStoreIos, FaGooglePlay, FaItchIo } from "react-icons/fa";
import { SiEpicgames, SiGogdotcom } from "react-icons/si";
import { RiXboxLine } from "react-icons/ri";

export class GameStoresEnum {
    static STEAM = 'steam';

    static IGM = 'igm';

    static PLATI = 'plati';

    static PS_STORE = 'playstation-store';

    static EGS = 'epic-games';

    static ESHOP = 'nintendo';

    static XBOX = 'xbox-store';

    static XBOX360 = 'xbox360';

    static GOG = 'gog';

    static APPSTORE = 'apple-appstore';

    static GOOGLE_PLAY = 'google-play';

    static ITCH_IO = 'itch';

    static PRIORITY = [
        GameStoresEnum.STEAM,
        GameStoresEnum.EGS,
        GameStoresEnum.GOG,
        GameStoresEnum.PS_STORE,
        GameStoresEnum.XBOX,
        GameStoresEnum.XBOX360,
        GameStoresEnum.ESHOP,
        GameStoresEnum.APPSTORE,
        GameStoresEnum.GOOGLE_PLAY,
        GameStoresEnum.ITCH_IO,
        GameStoresEnum.IGM,
        GameStoresEnum.PLATI,
    ];

    static getIcon(id: string) {
        switch (id) {
            case this.STEAM:
                return FaSteam;
            case this.PS_STORE:
                return FaPlaystation;
            case this.EGS:
                return SiEpicgames;
            case this.ESHOP:
                return BsNintendoSwitch;
            case this.XBOX:
                return FaXbox;
            case this.GOG:
                return SiGogdotcom;
            case this.XBOX360:
                return RiXboxLine;
            case this.APPSTORE:
                return FaAppStoreIos;
            case this.GOOGLE_PLAY:
                return FaGooglePlay;
            case this.ITCH_IO:
                return FaItchIo;
            default:
                return null;
        }
    }
}
