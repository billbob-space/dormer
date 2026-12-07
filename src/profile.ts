/** Device profile measured on a 2015 TV (UE40JU6000), 28 and 29 November 2026. See docs/COMPATIBILITY.md. */
var AUDIO = 'aac,mp3,ac3,eac3,mp2,pcm_s16le,pcm_s24le,aac_latm,flac,vorbis,dts';
/** Video ranges the TV shows correctly. Dolby Vision only with an SDR, HDR10 or HLG base layer. */
var VIDEO_RANGES = 'SDR|HDR10|HDR10Plus|HLG|DOVIWithSDR|DOVIWithHDR10|DOVIWithHLG';
function cond(c: string, p: string, v: string) { return { Condition: c, Property: p, Value: v, IsRequired: false }; }
function sub(f: string, m: string) { return { Format: f, Method: m }; }
export var profile = {
    Name: 'AVPlay Tizen 2015', MaxStreamingBitrate: 120000000, MaxStaticBitrate: 100000000, MusicStreamingTranscodingBitrate: 384000,
    DirectPlayProfiles: [
        { Container: 'mkv,webm', Type: 'Video', VideoCodec: 'h264,hevc,mpeg2video,vc1,mpeg4,msmpeg4v3,vp8', AudioCodec: AUDIO },
        { Container: 'mp4,m4v,mov', Type: 'Video', VideoCodec: 'h264,hevc,mpeg4', AudioCodec: AUDIO },
        { Container: 'ts,mpegts,m2ts', Type: 'Video', VideoCodec: 'h264,hevc,mpeg2video,vc1', AudioCodec: AUDIO },
        { Container: 'avi', Type: 'Video', VideoCodec: 'mpeg4,msmpeg4v3,h264', AudioCodec: 'mp3,ac3,aac,mp2,pcm_s16le' }
    ],
    TranscodingProfiles: [{
        Container: 'ts', Type: 'Video', Protocol: 'hls', Context: 'Streaming', VideoCodec: 'h264,hevc', AudioCodec: 'aac,ac3,eac3,mp3',
        MaxAudioChannels: '6', MinSegments: 1, BreakOnNonKeyFrames: false, CopyTimestamps: false
    }],
    ContainerProfiles: [],
    CodecProfiles: [
        {
            Type: 'Video', Codec: 'h264', Conditions: [
                cond('NotEquals', 'IsAnamorphic', 'true'), cond('EqualsAny', 'VideoProfile', 'high|main|baseline|constrained baseline'),
                cond('LessThanEqual', 'VideoLevel', '51'), cond('LessThanEqual', 'VideoBitDepth', '8')
            ]
        },
        {
            Type: 'Video', Codec: 'hevc', Conditions: [
                cond('NotEquals', 'IsAnamorphic', 'true'), cond('EqualsAny', 'VideoProfile', 'main|main 10'),
                cond('LessThanEqual', 'VideoLevel', '153'),
                // No Dolby Vision on this TV: only ranges whose base layer it can show. Plain 'DOVI' (profile 5,
                // IPT-PQ-c2, no fallback) is left out, so the server tone-maps it instead of sending purple and green.
                cond('EqualsAny', 'VideoRangeType', VIDEO_RANGES)
            ]
        },
        { Type: 'VideoAudio', Conditions: [cond('LessThanEqual', 'AudioChannels', '8')] }
    ],
    ResponseProfiles: [{ Type: 'Video', Container: 'm4v', MimeType: 'video/mp4' }],
    SubtitleProfiles: [
        sub('srt', 'External'), sub('subrip', 'External'), sub('vtt', 'External'), sub('webvtt', 'External'),
        sub('ass', 'External'), sub('ssa', 'External'),
        sub('pgssub', 'Encode'), sub('dvdsub', 'Encode'), sub('dvbsub', 'Encode')
    ]
};
