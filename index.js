const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

// --- AYARLAR ---
const TOKEN = 'MTU3NzMyOTM2OTAzNzE0ODMxMw.Gf75Pa.6_pjit68Pff-W7DXbxsbOsNFnA4AU3CLY2xlq4';
const CLIENT_ID = '1577329369037148313';
const HENRIK_API_KEY = 'HDEV-85ba2ff5-ada6-46db-839e-6b4706c5402b';
const REGION = 'eu';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// Valorant ranklarına göre ANSI renk kodları
function rankRenklendir(rankMetni) {
    const kucuk = rankMetni.toLowerCase();
    const RESET = '\u001b[0m';

    if (kucuk.includes('iron'))      return `\u001b[1;30m${kucuk}${RESET}`;
    if (kucuk.includes('bronze'))    return `\u001b[0;33m${kucuk}${RESET}`;
    if (kucuk.includes('silver'))    return `\u001b[1;37m${kucuk}${RESET}`;
    if (kucuk.includes('gold'))      return `\u001b[1;33m${kucuk}${RESET}`;
    if (kucuk.includes('platinum'))  return `\u001b[1;36m${kucuk}${RESET}`;
    if (kucuk.includes('diamond'))   return `\u001b[1;35m${kucuk}${RESET}`;
    if (kucuk.includes('ascendant')) return `\u001b[1;32m${kucuk}${RESET}`;
    if (kucuk.includes('immortal'))  return `\u001b[1;31m${kucuk}${RESET}`;
    if (kucuk.includes('radiant'))   return `\u001b[1;33m${kucuk}${RESET}`;

    return `\u001b[0;37m${kucuk}${RESET}`;
}

// Oyun modlarını kısa ve anlaşılır hale getirir
function modIsmiDuzenle(mode) {
    if (!mode) return 'Other';
    const m = mode.toLowerCase();
    if (m === 'competitive') return 'Ranked';
    if (m === 'swiftplay') return 'Swiftplay';
    if (m === 'unrated') return 'Unrated';
    if (m === 'deathmatch') return 'DM';
    if (m === 'team deathmatch') return 'TDM';
    if (m === 'spike rush') return 'Spike Rush';
    if (m === 'premier') return 'Premier';
    return mode;
}

function tarihSaatFormati(unixSec) {
    if (!unixSec) return '-';
    const d = new Date(unixSec * 1000);
    const gun = String(d.getDate()).padStart(2, '0');
    const ay = String(d.getMonth() + 1).padStart(2, '0');
    const yil = d.getFullYear();
    const saat = String(d.getHours()).padStart(2, '0');
    const dk = String(d.getMinutes()).padStart(2, '0');
    return `${gun}.${ay}.${yil} ${saat}:${dk}`;
}

function sureFormati(lengthSec) {
    if (!lengthSec || lengthSec <= 0) return '-';
    const dk = Math.floor(lengthSec / 60);
    const sn = lengthSec % 60;
    return `${dk}m ${String(sn).padStart(2, '0')}s`;
}

function ortalamaRankBul(oyuncular) {
    const tierMap = {
        'Iron 1': 3, 'Iron 2': 4, 'Iron 3': 5,
        'Bronze 1': 6, 'Bronze 2': 7, 'Bronze 3': 8,
        'Silver 1': 9, 'Silver 2': 10, 'Silver 3': 11,
        'Gold 1': 12, 'Gold 2': 13, 'Gold 3': 14,
        'Platinum 1': 15, 'Platinum 2': 16, 'Platinum 3': 17,
        'Diamond 1': 18, 'Diamond 2': 19, 'Diamond 3': 20,
        'Ascendant 1': 21, 'Ascendant 2': 22, 'Ascendant 3': 23,
        'Immortal 1': 24, 'Immortal 2': 25, 'Immortal 3': 26,
        'Radiant': 27
    };
    const tersMap = Object.fromEntries(Object.entries(tierMap).map(([k, v]) => [v, k]));
    const degerler = oyuncular
        .map(p => tierMap[p.currenttier_patched])
        .filter(n => typeof n === 'number');

    if (degerler.length === 0) return 'Unranked';
    const ort = Math.round(degerler.reduce((a, b) => a + b, 0) / degerler.length);
    return tersMap[ort] || 'Unranked';
}

function oyuncuSatirVerisiHazirla(p, toplamRound, hedefIsim, hedefEtiket) {
    const kills = p.stats?.kills ?? 0;
    const deaths = p.stats?.deaths ?? 0;
    const assists = p.stats?.assists ?? 0;
    const score = p.stats?.score ?? 0;
    const headshots = p.stats?.headshots ?? 0;
    const bodyshots = p.stats?.bodyshots ?? 0;
    const legshots = p.stats?.legshots ?? 0;
    const toplamVurus = headshots + bodyshots + legshots;

    const acs = Math.round(score / toplamRound);
    const trs = score;
    const artieksi = kills - deaths;
    const kd = deaths > 0 ? (kills / deaths).toFixed(1) : kills.toFixed(1);
    const adr = p.damage_made != null ? (p.damage_made / toplamRound).toFixed(1) : '-';
    const hs = toplamVurus > 0 ? `${Math.round((headshots / toplamVurus) * 100)}%` : '0%';
    const ddda = p.damage_made != null && p.damage_received != null
        ? `${p.damage_made - p.damage_received >= 0 ? '+' : ''}${p.damage_made - p.damage_received}`
        : '-';

    const seciliMi =
        p.name?.toLowerCase() === hedefIsim.toLowerCase() &&
        p.tag?.toLowerCase() === hedefEtiket.toLowerCase();

    return {
        seciliMi,
        ad: p.name || 'Bilinmiyor',
        etiket: p.tag || '',
        seviye: p.level ?? '-',
        rank: p.currenttier_patched || 'Unranked',
        ajanIkon: p.assets?.agent?.small || null,
        trs: String(trs),
        acs: String(acs),
        k: String(kills),
        d: String(deaths),
        a: String(assists),
        artieksi: `${artieksi >= 0 ? '+' : ''}${artieksi}`,
        kd: String(kd),
        ddda: String(ddda),
        adr: String(adr),
        hs: String(hs),
        kast: '-',
        fk: '-',
        fd: '-',
        mk: '-'
    };
}

async function sonMacSkorTablosuOlustur(mac, hedefIsim, hedefEtiket) {
    const genislik = 1480;
    const ustBarYukseklik = 56;
    const skorBandYukseklik = 76;
    const grupBaslikYukseklik = 34;
    const satirYukseklik = 56;
    const satirBosluk = 3;

    const tumOyuncular = mac.players?.all_players || [];
    const teamA = tumOyuncular.filter(p => p.team?.toLowerCase() === 'blue');
    const teamB = tumOyuncular.filter(p => p.team?.toLowerCase() === 'red');

    const skorA = mac.teams?.blue?.rounds_won ?? 0;
    const skorB = mac.teams?.red?.rounds_won ?? 0;
    const toplamRound = Math.max(skorA + skorB, 1);
    const rauntlar = Array.isArray(mac.rounds) ? mac.rounds : [];

    const satirA = teamA.slice(0, 5).map(p => oyuncuSatirVerisiHazirla(p, toplamRound, hedefIsim, hedefEtiket));
    const satirB = teamB.slice(0, 5).map(p => oyuncuSatirVerisiHazirla(p, toplamRound, hedefIsim, hedefEtiket));

    const yukseklik =
        ustBarYukseklik +
        skorBandYukseklik +
        (grupBaslikYukseklik + satirA.length * (satirYukseklik + satirBosluk)) +
        (grupBaslikYukseklik + satirB.length * (satirYukseklik + satirBosluk)) +
        24;

    const canvas = createCanvas(genislik, yukseklik);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#121a24';
    ctx.fillRect(0, 0, genislik, yukseklik);

    ctx.fillStyle = '#172230';
    ctx.fillRect(0, 0, genislik, ustBarYukseklik);

    ctx.fillStyle = '#263547';
    ctx.fillRect(0, ustBarYukseklik - 2, genislik, 2);

    const modAdi = mac.metadata?.mode || 'Match';
    const haritaAdi = mac.metadata?.map || 'Unknown';
    const tarihMetni = tarihSaatFormati(mac.metadata?.game_start);
    const sureMetni = sureFormati(mac.metadata?.game_length);
    const ortRank = ortalamaRankBul(tumOyuncular);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(modAdi, 24, 24);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px sans-serif';
    ctx.fillText(haritaAdi, 24, 44);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`Team A   ${skorA} : ${skorB}   Team B`, 175, 34);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText(`${tarihMetni}   ${sureMetni}`, 395, 34);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Average Rank: ', 615, 34);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(ortRank, 712, 34);

    const bandY = ustBarYukseklik;
    ctx.fillStyle = '#141e2b';
    ctx.fillRect(0, bandY, genislik, skorBandYukseklik);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, bandY + skorBandYukseklik - 3, 330, 3);
    ctx.fillStyle = '#233244';
    ctx.fillRect(330, bandY + skorBandYukseklik - 3, genislik - 330, 3);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px sans-serif';
    ctx.fillText('Team A', 24, bandY + 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(String(skorA), 86, bandY + 32);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px sans-serif';
    ctx.fillText('Team B', 24, bandY + 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(String(skorB), 86, bandY + 60);

    const rauntBaslangicX = 165;
    const rauntAdim = 52;
    const maxRaunt = Math.max(rauntlar.length, skorA + skorB, 13);

    for (let i = 0; i < Math.min(maxRaunt, 24); i++) {
        const rx = rauntBaslangicX + i * rauntAdim;
        const r = rauntlar[i];
        const kazananTakim = r?.winning_team?.toLowerCase();

        ctx.fillStyle = '#64748b';
        ctx.font = '12px sans-serif';
        ctx.fillText(String(i + 1), rx + 12, bandY + 64);

        if (kazananTakim === 'blue') {
            ctx.fillStyle = '#2dd4bf';
            ctx.fillRect(rx + 6, bandY + 18, 18, 18);
        } else if (kazananTakim === 'red') {
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(rx + 6, bandY + 26, 18, 18);
        } else {
            ctx.fillStyle = '#334155';
            ctx.fillRect(rx + 8, bandY + 24, 14, 14);
        }
    }

    const tumSatirlar = [...satirA, ...satirB];
    const ikonlar = await Promise.all(
        tumSatirlar.map(async s => {
            if (!s.ajanIkon) return null;
            try {
                return await loadImage(s.ajanIkon);
            } catch {
                return null;
            }
        })
    );

    const kolonlar = [
        { ad: 'TRS',   x: 455, gen: 65 },
        { ad: 'ACS',   x: 535, gen: 65 },
        { ad: 'K',     x: 615, gen: 40 },
        { ad: 'D',     x: 660, gen: 40 },
        { ad: 'A',     x: 705, gen: 40 },
        { ad: '+/-',   x: 755, gen: 55 },
        { ad: 'K/D',   x: 825, gen: 55 },
        { ad: 'DDΔ',   x: 895, gen: 65 },
        { ad: 'ADR',   x: 975, gen: 75 },
        { ad: 'HS%',   x: 1065, gen: 60 },
        { ad: 'KAST',  x: 1135, gen: 65 },
        { ad: 'FK',    x: 1215, gen: 45 },
        { ad: 'FD',    x: 1265, gen: 45 },
        { ad: 'MK',    x: 1315, gen: 45 }
    ];

    function takimGrubuCiz(baslik, ortRankTakim, satirListesi, ikonBaslangicIndex, baslangicY, vurguRenk) {
        ctx.fillStyle = '#192534';
        ctx.fillRect(0, baslangicY, genislik, grupBaslikYukseklik);

        ctx.fillStyle = vurguRenk;
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(baslik, 18, baslangicY + 22);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '13px sans-serif';
        ctx.fillText(`Avg. Rank: ${ortRankTakim}`, 105, baslangicY + 22);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 13px sans-serif';
        kolonlar.forEach(k => {
            ctx.fillText(k.ad, k.x, baslangicY + 22);
        });

        satirListesi.forEach((s, idx) => {
            const y = baslangicY + grupBaslikYukseklik + idx * (satirYukseklik + satirBosluk);
            const ikon = ikonlar[ikonBaslangicIndex + idx];

            ctx.fillStyle = s.seciliMi ? '#22354d' : (idx % 2 === 0 ? '#182230' : '#151e2a');
            ctx.fillRect(0, y, genislik, satirYukseklik);

            if (s.seciliMi) {
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(0, y, 4, satirYukseklik);
            }

            if (ikon) {
                ctx.drawImage(ikon, 18, y + 6, 44, 44);
            } else {
                ctx.fillStyle = '#273549';
                ctx.fillRect(18, y + 6, 44, 44);
            }

            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText(String(s.seviye), 18, y + 54);

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 15px sans-serif';
            ctx.fillText(s.ad, 76, y + 25);

            ctx.fillStyle = '#94a3b8';
            ctx.font = '13px sans-serif';
            ctx.fillText(`#${s.etiket}`, 76 + ctx.measureText(s.ad).width + 6, y + 25);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = '12px sans-serif';
            ctx.fillText(s.rank, 76, y + 44);

            const degerHaritasi = {
                'TRS': s.trs,
                'ACS': s.acs,
                'K': s.k,
                'D': s.d,
                'A': s.a,
                '+/-': s.artieksi,
                'K/D': s.kd,
                'DDΔ': s.ddda,
                'ADR': s.adr,
                'HS%': s.hs,
                'KAST': s.kast,
                'FK': s.fk,
                'FD': s.fd,
                'MK': s.mk
            };

            kolonlar.forEach(k => {
                const val = degerHaritasi[k.ad] ?? '-';
                ctx.font = k.ad === 'ACS' || k.ad === 'K/D' ? 'bold 14px sans-serif' : '14px sans-serif';

                if (k.ad === '+/-' || k.ad === 'DDΔ') {
                    if (val.startsWith('+')) ctx.fillStyle = '#34d399';
                    else if (val.startsWith('-')) ctx.fillStyle = '#f87171';
                    else ctx.fillStyle = '#e2e8f0';
                } else if (k.ad === 'ACS') {
                    ctx.fillStyle = '#ffffff';
                } else if (k.ad === 'K/D') {
                    ctx.fillStyle = '#38bdf8';
                } else {
                    ctx.fillStyle = '#cbd5e1';
                }

                ctx.fillText(val, k.x, y + 33);
            });
        });
    }

    const grupAY = ustBarYukseklik + skorBandYukseklik;
    takimGrubuCiz('Team A', ortalamaRankBul(teamA), satirA, 0, grupAY, '#38bdf8');

    const grupBY = grupAY + grupBaslikYukseklik + satirA.length * (satirYukseklik + satirBosluk) + 6;
    takimGrubuCiz('Team B', ortalamaRankBul(teamB), satirB, satirA.length, grupBY, '#f472b6');

    return canvas.toBuffer('image/png');
}

const commands = [
    new SlashCommandBuilder()
        .setName('rank')
        .setDescription('Shows the player current rank and peak rank.')
        .addStringOption(option =>
            option.setName('oyuncu')
                .setDescription('Riot ID (Örn: gemini#3344)')
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName('sonmac')
        .setDescription('Oyuncunun son maçının 5v5 skor tablosu görselini gösterir.')
        .addStringOption(option =>
            option.setName('oyuncu')
                .setDescription('Riot ID (Örn: gemini#3344)')
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName('tracker')
        .setDescription('Oyuncunun son 10 maç geçmişini gösterir.')
        .addStringOption(option =>
            option.setName('oyuncu')
                .setDescription('Riot ID (Örn: gemini#3344)')
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName('profil')
        .setDescription('Oyuncunun hesap seviyesini, rankını ve oyuncu kartını gösterir.')
        .addStringOption(option =>
            option.setName('oyuncu')
                .setDescription('Riot ID (Örn: gemini#3344)')
                .setRequired(true)
        )
].map(cmd => cmd.toJSON());

client.once('clientReady', async () => {
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
        await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
        console.log(`Bot aktif: ${client.user.tag} | /rank, /sonmac (Görsel), /tracker ve /profil hazır.`);
    } catch (err) {
        console.error('Komut kayıt hatası:', err);
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const girdi = interaction.options.getString('oyuncu').trim();

    if (!girdi.includes('#')) {
        return interaction.reply({
            content: 'Lütfen geçerli bir Riot ID girin. Örnek: `gemini#3344`',
            ephemeral: true
        });
    }

    const [isim, etiket] = girdi.split('#');
    if (!isim || !etiket) {
        return interaction.reply({
            content: 'Kullanıcı adı veya etiket eksik. Örnek: `gemini#3344`',
            ephemeral: true
        });
    }

    if (interaction.commandName === 'rank') {
        await interaction.deferReply();

        try {
            const url = `https://api.henrikdev.xyz/valorant/v2/mmr/${REGION}/${encodeURIComponent(isim)}/${encodeURIComponent(etiket)}`;
            const response = await fetch(url, {
                headers: { 'Authorization': HENRIK_API_KEY }
            });

            if (!response.ok) {
                return interaction.editReply('Sonuç bulunamadı veya oyuncunun tracker profili gizli.');
            }

            const veri = await response.json();
            const data = veri.data;

            if (!data || !data.current_data) {
                return interaction.editReply('Sonuç bulunamadı veya oyuncunun tracker profili gizli.');
            }

            const guncelRank = data.current_data.currenttierpatched || 'Unranked';
            const guncelRR = data.current_data.ranking_in_tier ?? 0;
            const peakRank = data.highest_rank?.patched_tier || 'Unranked';

            const isHighElo = guncelRank.includes('Immortal') || guncelRank.includes('Radiant');
            const guncelMetin = isHighElo ? `${guncelRank} (${guncelRR} RR)` : guncelRank;

            const BOLD = '\u001b[1;37m';
            const GRAY = '\u001b[0;30m';
            const RESET = '\u001b[0m';

            const cikti = [
                '```ansi',
                `${BOLD}güncel rank${RESET} ${rankRenklendir(guncelMetin)}  ${GRAY}│${RESET}  ${BOLD}peak rank${RESET} ${rankRenklendir(peakRank)}`,
                '```'
            ].join('\n');

            await interaction.editReply(cikti);
        } catch (error) {
            console.error('Rank Sorgu Hatası:', error);
            await interaction.editReply('Sonuç bulunamadı veya oyuncunun tracker profili gizli.');
        }
    }

    if (interaction.commandName === 'sonmac') {
        await interaction.deferReply();

        try {
            const url = `https://api.henrikdev.xyz/valorant/v3/matches/${REGION}/${encodeURIComponent(isim)}/${encodeURIComponent(etiket)}?size=1`;
            const response = await fetch(url, {
                headers: { 'Authorization': HENRIK_API_KEY }
            });

            if (!response.ok) {
                return interaction.editReply('Son maç verisi alınamadı veya profil gizli.');
            }

            const veri = await response.json();
            const mac = veri.data?.[0];

            if (!mac || !mac.players?.all_players) {
                return interaction.editReply('Bu oyuncuya ait son maç bulunamadı.');
            }

            const gorselBuffer = await sonMacSkorTablosuOlustur(mac, isim, etiket);
            const dosya = new AttachmentBuilder(gorselBuffer, { name: 'sonmac.png' });

            await interaction.editReply({ files: [dosya] });
        } catch (error) {
            console.error('Son Maç Görsel Hatası:', error);
            await interaction.editReply('Son maç skor tablosu görseli oluşturulurken bir hata oluştu.');
        }
    }

    if (interaction.commandName === 'tracker') {
        await interaction.deferReply();

        try {
            const url = `https://api.henrikdev.xyz/valorant/v3/matches/${REGION}/${encodeURIComponent(isim)}/${encodeURIComponent(etiket)}?size=10`;
            const response = await fetch(url, {
                headers: { 'Authorization': HENRIK_API_KEY }
            });

            if (!response.ok) {
                return interaction.editReply('Maç geçmişi alınamadı veya oyuncunun profili gizli.');
            }

            const veri = await response.json();
            const maclar = veri.data;

            if (!maclar || maclar.length === 0) {
                return interaction.editReply('Bu oyuncuya ait maç geçmişi bulunamadı.');
            }

            const GREEN = '\u001b[1;32m';
            const RED   = '\u001b[1;31m';
            const CYAN  = '\u001b[1;36m';
            const WHITE = '\u001b[1;37m';
            const GRAY  = '\u001b[0;37m';
            const RESET = '\u001b[0m';

            const satirlar = maclar.map((mac, index) => {
                const oyuncu = mac.players?.all_players?.find(
                    p => p.name.toLowerCase() === isim.toLowerCase() && p.tag.toLowerCase() === etiket.toLowerCase()
                );
                if (!oyuncu) return null;

                const mod = modIsmiDuzenle(mac.metadata.mode).padEnd(10, ' ');
                const harita = (mac.metadata.map || 'Bilinmiyor').padEnd(9, ' ');
                const ajan = (oyuncu.character || '-').padEnd(9, ' ');
                const kda = `${oyuncu.stats.kills}/${oyuncu.stats.deaths}/${oyuncu.stats.assists}`.padEnd(8, ' ');

                const takimKey = oyuncu.team?.toLowerCase();
                let sonucYazisi = `${GRAY}PLAY${RESET}`;
                let skorYazisi = '  -  ';

                if (takimKey === 'red' || takimKey === 'blue') {
                    const rakipKey = takimKey === 'red' ? 'blue' : 'red';
                    const bizimSkor = mac.teams?.[takimKey]?.rounds_won ?? 0;
                    const rakipSkor = mac.teams?.[rakipKey]?.rounds_won ?? 0;
                    const kazandi = mac.teams?.[takimKey]?.has_won;

                    if (bizimSkor === rakipSkor) {
                        sonucYazisi = `${GRAY}DRAW${RESET}`;
                    } else if (kazandi) {
                        sonucYazisi = `${GREEN}WIN ${RESET}`;
                    } else {
                        sonucYazisi = `${RED}LOSE${RESET}`;
                    }
                    skorYazisi = `${String(bizimSkor).padStart(2, ' ')}-${String(rakipSkor).padEnd(2, ' ')}`;
                }

                const sira = String(index + 1).padStart(2, '0');
                return `${GRAY}${sira}.${RESET} ${sonucYazisi} │ ${CYAN}${mod}${RESET} │ ${WHITE}${harita}${RESET} │ ${skorYazisi} │ ${ajan} │ ${kda}`;
            }).filter(Boolean);

            const cikti = [
                `**${isim}#${etiket}** — Son ${satirlar.length} Maç`,
                '```ansi',
                ...satirlar,
                '```'
            ].join('\n');

            await interaction.editReply(cikti);
        } catch (error) {
            console.error('Tracker Sorgu Hatası:', error);
            await interaction.editReply('Maç geçmişi çekilirken bir hata oluştu.');
        }
    }

    if (interaction.commandName === 'profil') {
        await interaction.deferReply();

        try {
            const hesapUrl = `https://api.henrikdev.xyz/valorant/v1/account/${encodeURIComponent(isim)}/${encodeURIComponent(etiket)}`;
            const mmrUrl = `https://api.henrikdev.xyz/valorant/v2/mmr/${REGION}/${encodeURIComponent(isim)}/${encodeURIComponent(etiket)}`;

            const [hesapRes, mmrRes] = await Promise.all([
                fetch(hesapUrl, { headers: { 'Authorization': HENRIK_API_KEY } }),
                fetch(mmrUrl, { headers: { 'Authorization': HENRIK_API_KEY } })
            ]);

            if (!hesapRes.ok) {
                return interaction.editReply('Hesap bilgisi bulunamadı veya profil gizli.');
            }

            const hesapVeri = await hesapRes.json();
            const hesap = hesapVeri.data;

            if (!hesap) {
                return interaction.editReply('Hesap bilgisi bulunamadı.');
            }

            let rankMetni = 'Unranked';
            let peakMetni = 'Unranked';

            if (mmrRes.ok) {
                const mmrVeri = await mmrRes.json();
                const mmr = mmrVeri.data;
                if (mmr?.current_data?.currenttierpatched) {
                    const rr = mmr.current_data.ranking_in_tier ?? 0;
                    rankMetni = `${mmr.current_data.currenttierpatched} (${rr} RR)`;
                }
                if (mmr?.highest_rank?.patched_tier) {
                    peakMetni = mmr.highest_rank.patched_tier;
                }
            }

            const embed = new EmbedBuilder()
                .setColor(0x5865f2)
                .setTitle(`${hesap.name}#${hesap.tag}`)
                .setDescription(`**Bölge:** ${(hesap.region || REGION).toUpperCase()}  │  **Seviye:** ${hesap.account_level ?? '-'}`)
                .setThumbnail(hesap.card?.small || null)
                .setImage(hesap.card?.wide || null)
                .addFields(
                    { name: 'Güncel Rank', value: rankMetni, inline: true },
                    { name: 'Peak Rank', value: peakMetni, inline: true },
                    { name: 'Son Güncelleme', value: hesap.last_update || '-', inline: false }
                );

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Profil Sorgu Hatası:', error);
            await interaction.editReply('Profil bilgisi çekilirken bir hata oluştu.');
        }
    }
});

client.login(TOKEN);