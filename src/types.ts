interface UserData { Played?: boolean; IsFavorite?: boolean; PlaybackPositionTicks?: number; PlayedPercentage?: number; UnplayedItemCount?: number; }
export interface Stream { Index: number; Type: string; Codec?: string; Language?: string; DisplayTitle?: string; DeliveryMethod?: string; Width?: number; Height?: number; BitRate?: number; }
export interface Source {
    Id: string; Container?: string; ETag?: string; Size?: number; Path?: string; Bitrate?: number; SupportsDirectPlay?: boolean; TranscodingUrl?: string;
    DefaultAudioStreamIndex?: number; DefaultSubtitleStreamIndex?: number; MediaStreams?: Stream[];
}
export interface Person { Id: string; Name: string; Role?: string; Type?: string; PrimaryImageTag?: string; }
export interface Item {
    Id: string; Name: string; Type: string; CollectionType?: string; ProductionYear?: number; Overview?: string; RunTimeTicks?: number;
    CommunityRating?: number; OfficialRating?: string; Genres?: string[]; SeriesId?: string; SeriesName?: string; SeasonId?: string;
    IndexNumber?: number; ParentIndexNumber?: number; ImageTags?: { [k: string]: string }; BackdropImageTags?: string[];
    ParentBackdropItemId?: string; ParentBackdropImageTags?: string[]; ParentLogoItemId?: string; ParentLogoImageTag?: string;
    SeriesPrimaryImageTag?: string; UserData?: UserData; CanDelete?: boolean; Path?: string; PartCount?: number; IndexNumberEnd?: number; MediaSources?: Source[];
    People?: Person[]; Studios?: { Name: string }[]; Tags?: string[];
    Chapters?: any; Trickplay?: any;
}
export interface List { Items: Item[]; TotalRecordCount: number; }
export interface PlaybackInfo { PlaySessionId: string; MediaSources: Source[]; ErrorCode?: string; }
export interface Account { server: string; token: string; user: string; device: string; name?: string; }
/** Callback: null error = success. */
export type Callback<T> = (error: string | null, value?: T) => void;
