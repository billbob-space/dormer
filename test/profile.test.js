const test=require('node:test'),A=require('node:assert');const{profile}=require('../build/js/profile');
function ranges(codec){const p=profile.CodecProfiles.find(c=>c.Codec===codec);const c=p&&p.Conditions.find(x=>x.Property==='VideoRangeType');return c?c.Value.split('|'):null;}
test('HEVC Dolby Vision profile 5 is not direct played',()=>{const r=ranges('hevc');A.ok(r,'hevc declares VideoRangeType');A.ok(!r.includes('DOVI'));});
test('HEVC SDR, HDR10 and Dolby Vision with a fallback layer still direct play',()=>{const r=ranges('hevc');for(const v of['SDR','HDR10','DOVIWithHDR10','DOVIWithSDR'])A.ok(r.includes(v),v);});
