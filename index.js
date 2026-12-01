const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder } = require('discord.js');

// --- AYARLAR ---
const TOKEN = 'MTU3NzMyOTM2OTAzNzE0ODMxMw.Gf75Pa.6_pjit68Pff-W7DXbxsbOsNFnA4AU3CLY2xlq4';
const CLIENT_ID = '1577329369037148313';
const HENRIK_API_KEY = 'HDEV-85ba2ff5-ada6-46db-839e-6b4706c5402b';
const REGION = 'eu';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// Valorant ranklarına göre ANSI renk kodları (Kalın + Renk)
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
        .setDescription('Oyuncunun son maç özetini ve pre girdiği kişileri gösterir.')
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
        console.log(`Bot aktif: ${client.user.tag} | /rank, /sonmac, /tracker ve /profil hazır.`);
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

    // --- /rank KOMUTU ---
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

    // --- /sonmac KOMUTU ---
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

            const tumOyuncular = mac.players.all_players;
            const oyuncu = tumOyuncular.find(
                p => p.name.toLowerCase() === isim.toLowerCase() && p.tag.toLowerCase() === etiket.toLowerCase()
            );

            if (!oyuncu) {
                return interaction.editReply('Oyuncu maç verisinde eşleştirilemedi.');
            }

            const takimKey = oyuncu.team.toLowerCase();
            const rakipKey = takimKey === 'red' ? 'blue' : 'red';
            const bizimSkor = mac.teams?.[takimKey]?.rounds_won ?? 0;
            const rakipSkor = mac.teams?.[rakipKey]?.rounds_won ?? 0;
            const kazandi = mac.teams?.[takimKey]?.has_won ?? false;

            const preListesi = tumOyuncular.filter(
                p => p.party_id === oyuncu.party_id && p.puuid !== oyuncu.puuid
            );
            const preMetni = preListesi.length > 0
                ? preListesi.map(p => `${p.name}#${p.tag} (${p.character})`).join(', ')
                : 'Solo';

            const { kills, deaths, assists, headshots, bodyshots, legshots, score } = oyuncu.stats;
            const toplamVurus = headshots + bodyshots + legshots;
            const hsYuzde = toplamVurus > 0 ? Math.round((headshots / toplamVurus) * 100) : 0;
            const toplamRound = (bizimSkor + rakipSkor) || 1;
            const acs = Math.round(score / toplamRound);

            const embed = new EmbedBuilder()
                .setColor(kazandi ? 0x2ecc71 : 0xe74c3c)
                .setTitle(`${oyuncu.name}#${oyuncu.tag} — ${mac.metadata.map} (${kazandi ? 'Galibiyet' : 'Mağlubiyet'})`)
                .setDescription(`**Mod:** ${modIsmiDuzenle(mac.metadata.mode)}  │  **Skor:** ${bizimSkor} - ${rakipSkor}  │  **Ajan:** ${oyuncu.character}`)
                .setThumbnail(oyuncu.assets?.agent?.small || null)
                .addFields(
                    { name: 'K / D / A', value: `${kills} / ${deaths} / ${assists}`, inline: true },
                    { name: 'ACS', value: `${acs}`, inline: true },
                    { name: 'HS%', value: `%${hsYuzde}`, inline: true },
                    { name: 'Pre', value: preMetni, inline: false }
                );

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Son Maç Sorgu Hatası:', error);
            await interaction.editReply('Son maç bilgisi çekilirken bir hata oluştu.');
        }
    }

    // --- /tracker KOMUTU (SON 10 MAÇ) ---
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

                // Deathmatch gibi takım olmayan modlar için kontrol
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

    // --- /profil KOMUTU ---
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