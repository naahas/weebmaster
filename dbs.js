// ============================================
// WEEBMASTER - Database Connection (Supabase)
// ============================================

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ ERREUR: Variables Supabase manquantes dans .env');
    process.exit(1);
}

// Client Supabase avec service role (accès complet)
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// ============================================
// 🎯 FILTRES SÉRIES CENTRALISÉS
// ============================================
// ============================================
// Banque de questions en mémoire
// ============================================
// Chaque question tirée déclenchait une requête Supabase qui rapatriait toutes
// les questions de la difficulté. À quinze parties en parallèle, c'était une
// requête par seconde et une demi-seconde d'attente avant chaque question.
// Le corpus tient en mémoire : on le charge une fois, on le relit sur place.
let banque = null;
let banqueChargeeA = 0;
let chargementEnCours = null;
const BANQUE_TTL = 10 * 60 * 1000;

// ⚠️ SUPABASE NE REND JAMAIS PLUS DE MILLE LIGNES par requête. C'est le plafond
// « max-rows » de PostgREST, il ne lève aucune erreur, et il ne se voit pas : on
// reçoit mille lignes et l'on croit avoir tout.
//
// La banque a franchi ce seuil le 13 septembre 2026. Six questions étaient alors
// devenues invisibles — pour le jeu comme pour le back-office, qui affichait
// « 1000 / 1000 » en en ayant 1006 —, et rien ne le signalait. Le trou grandit
// d'une question à chaque ajout.
//
// Toute lecture qui peut dépasser mille lignes passe donc par ici. La requête est
// refabriquée à chaque page : un constructeur Supabase ne se rejoue pas.
const PAGE_SUPABASE = 1000;
async function toutesLesLignes(faireRequete) {
    const tout = [];
    for (let debut = 0; ; debut += PAGE_SUPABASE) {
        const { data, error } = await faireRequete().range(debut, debut + PAGE_SUPABASE - 1);
        if (error) throw error;
        tout.push(...(data || []));
        if (!data || data.length < PAGE_SUPABASE) return tout;
    }
}

async function chargerBanque(supabase) {
    banque = await toutesLesLignes(() => supabase.from('questions').select('*'));
    banqueChargeeA = Date.now();
    console.log(`📚 Banque de questions chargée : ${banque.length} questions`);
    return banque;
}

// Une seule requête même si dix parties la demandent en même temps
async function assurerBanque(supabase) {
    if (banque && Date.now() - banqueChargeeA < BANQUE_TTL) return banque;
    if (!chargementEnCours) {
        chargementEnCours = chargerBanque(supabase).finally(() => { chargementEnCours = null; });
    }
    return chargementEnCours;
}

// Le back-office vient de toucher au corpus : la copie en mémoire est périmée
function invaliderBanque() {
    banqueChargeeA = 0;
}

const SERIES_FILTERS = {
    overall: {
        name: 'Overall',
        icon: '🌐',
        series: []
    },
    big3: {
        name: 'Big 3',
        icon: '👑',
        series: ['One Piece', 'Naruto', 'Bleach']
    },
    mainstream: {
        name: 'Mainstream',
        icon: '⭐',
        series: [
            'One Piece', 'Naruto', 'Bleach', 'Hunter Hunter',
            'Shingeki no Kyojin', 'Fullmetal Alchemist', 'Death Note',
            'Dragon Ball', 'Demon Slayer', 'Jojo\'s Bizarre Adventure', 'My Hero Academia',
            'Fairy Tail', 'Tokyo Ghoul', 'Nanatsu no Taizai', 'Kuroko no Basket', 'Chainsaw Man' , 'Black Clover'
        ]
    },
    // ⏳ MESURE TEMPORAIRE — les quatre filtres d'UNE SEULE série sont suspendus,
    // le temps d'étoffer leurs banques. Ils sont ici, en commentaire : les
    // remettre, c'est retirer les barres. ⚠️ Il faut aussi les rendre à
    // « serieCartes » dans app.js, sinon le serveur les accepte mais personne ne
    // peut les choisir.
    //
    // La raison n'est pas seulement le volume, mais le GOULOT par difficulté. En
    // mode Points, le barème réclame 10 % d'extreme, soit deux questions par
    // partie de vingt, et une question tirée ne peut pas retomber tant que sa
    // difficulté n'est pas épuisée :
    //
    //     One Piece    88 questions, dont  4 extreme  → épuisé en 2 parties
    //     Dragon Ball  89 questions, dont  3 extreme  → épuisé en 1 partie
    //     Naruto       82 questions, dont  3 extreme  → épuisé en 1 partie
    //     Bleach       48 questions, dont  0 extreme  → RIEN À SERVIR
    //
    // Bleach est le cas qui tranche : son sac d'extreme est vide, donc le mode
    // Points ne peut tout simplement pas honorer son barème sur ce filtre.
    //
    // « Big 3 » reste, lui : il réunit One Piece, Naruto et Bleach, soit 218
    // questions et 7 extreme — c'est un sac, pas un fond de tiroir.
    //
    // onepiece:   { name: 'One Piece',   icon: '🏴‍☠️', series: ['One Piece'] },
    // naruto:     { name: 'Naruto',      icon: '🍥',  series: ['Naruto'] },
    // dragonball: { name: 'Dragon Ball', icon: '🐉',  series: ['Dragon Ball', 'Dragon Ball Z', 'Dragon Ball Super'] },
    // bleach:     { name: 'Bleach',      icon: '⚔️',  series: ['Bleach'] },
};

// Helper pour obtenir les séries d'un filtre
const getFilterSeries = (filterId) => SERIES_FILTERS[filterId]?.series || [];

// ============================================
// Fonctions utilitaires pour la base de données
// ============================================

const db = {
    // ========== QUESTIONS ==========
    // Aucune difficulté n'atteint mille questions aujourd'hui — la plus fournie
    // en compte 266 — mais elle y viendra, et le plafond ne préviendra pas.
    async getQuestionsByDifficulty(difficulty) {
        return toutesLesLignes(() => supabase
            .from('questions')
            .select('*')
            .eq('difficulty', difficulty));
    },

    async getAvailableQuestionsCount(serieFilter = 'overall', excludeIds = []) {
        const toutes = await assurerBanque(supabase);
        const series = getFilterSeries(serieFilter);
        const filtree = serieFilter !== 'overall' && series.length > 0 ? new Set(series) : null;

        const dansLeFiltre = toutes.filter(q => !filtree || filtree.has(q.serie));
        if (excludeIds.length === 0) return dansLeFiltre.length;

        const exclus = new Set(excludeIds);
        return dansLeFiltre.filter(q => !exclus.has(q.id)).length;
    },

    // 🆕 MODIFIÉ: Éviter les questions en double + Filtre série + Fallback
    async getRandomQuestions(difficulty, count = 1, excludeIds = [], serieFilter = 'overall', excludeSeries = [], noSpoil = false) {
        const toutes = await assurerBanque(supabase);
        const series = getFilterSeries(serieFilter);
        const filtree = serieFilter !== 'overall' && series.length > 0
            ? new Set(series) : null;

        // Le tri en place plus bas mordrait sur la banque : on travaille sur une copie
        const questions = toutes.filter(q =>
            q.difficulty === difficulty &&
            (!filtree || filtree.has(q.serie)) &&
            (!noSpoil || q.is_spoil === false));

        // Système de fallback (reste identique)
        if (!questions || questions.length === 0) {
            console.log(`⚠️ [DBS] Aucune question trouvée pour difficulté "${difficulty}" avec filtre "${serieFilter}"`);

            const fallbackOrder = getFallbackDifficulties(difficulty);
            console.log(`🔄 [DBS] Tentative fallback sur: ${fallbackOrder.join(' → ')}`);

            for (const fallbackDiff of fallbackOrder) {
                console.log(`🔄 [DBS] Essai difficulté: ${fallbackDiff}`);

                const fallbackQuestions = await this.getRandomQuestions(
                    fallbackDiff,
                    count,
                    excludeIds,
                    serieFilter,
                    excludeSeries,
                    noSpoil
                );

                if (fallbackQuestions.length > 0) {
                    console.log(`✅ [DBS] Fallback réussi ! ${fallbackQuestions.length} question(s) trouvée(s) en difficulté "${fallbackDiff}"`);
                    return fallbackQuestions;
                }
            }

            console.error(`❌ [DBS] AUCUNE question disponible pour le filtre "${serieFilter}" (toutes difficultés essayées)`);
            return [];
        }

        console.log(`✅ [DBS] ${questions.length} question(s) trouvée(s) pour difficulté "${difficulty}" avec filtre "${serieFilter}"`);

        let availableQuestions = questions.filter(q => !excludeIds.includes(q.id));

        if (excludeSeries && excludeSeries.length > 0) {
            const withoutRecentSeries = availableQuestions.filter(q => !excludeSeries.includes(q.serie));

            if (withoutRecentSeries.length > 0) {
                console.log(`🔄 ${excludeSeries.length} série(s) exclue(s), ${withoutRecentSeries.length} questions restantes`);
                availableQuestions = withoutRecentSeries;
            } else {
                console.log(`⚠️ Pas assez de questions hors séries récentes - on garde tout`);
            }
        }

        if (availableQuestions.length === 0) {
            console.log(`⚠️ Toutes les questions "${difficulty}" ont été utilisées, reset de cette difficulté...`);
            
            // Retirer les IDs de cette difficulté du tableau excludeIds (mutation directe = met à jour gameState)
            const resetIds = new Set(questions.map(q => q.id));
            for (let i = excludeIds.length - 1; i >= 0; i--) {
                if (resetIds.has(excludeIds[i])) {
                    excludeIds.splice(i, 1);
                }
            }
            console.log(`✅ ${resetIds.size} questions "${difficulty}" réactivées, ${excludeIds.length} autres difficultés toujours exclues`);
            
            availableQuestions = questions;
        }

        // 🎲 Fisher-Yates sur une copie : `sort(() => 0.5 - Math.random())` favorisait
        // certaines questions.
        const melange = [...availableQuestions];
        for (let i = melange.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [melange[i], melange[j]] = [melange[j], melange[i]];
        }
        return melange.slice(0, count);
    },

    async getAllQuestions() {
        return assurerBanque(supabase);
    },

    // Le back-office a modifié le corpus : la copie en mémoire ne vaut plus rien
    invaliderBanque,

    // ========== BOMBANIME SUGGESTIONS ==========
    async createSuggestion({ type, anime, characterName, variantOf, details, submittedBy }) {
        const { data, error } = await supabase
            .from('bombanime_suggestions')
            .insert({
                type,
                anime,
                character_name: characterName,
                variant_of: variantOf || null,
                details: details || null,
                submitted_by: submittedBy,
                status: 'pending'
            })
            .select()
            .single();

        if (error) throw error;
        console.log(`📝 Suggestion BombAnime créée: ${type} - ${characterName} (${anime})`);
        return data;
    },

    async getSuggestions(status = null, limit = 50) {
        let query = supabase
            .from('bombanime_suggestions')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(limit);

        if (status) {
            query = query.eq('status', status);
        }

        const { data, error } = await query;
        if (error) throw error;
        return data || [];
    },

    async updateSuggestionStatus(id, status, adminNotes = null) {
        const updateData = {
            status,
            updated_at: new Date().toISOString()
        };
        
        if (adminNotes !== null) {
            updateData.admin_notes = adminNotes;
        }

        const { data, error } = await supabase
            .from('bombanime_suggestions')
            .update(updateData)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        console.log(`✅ Suggestion ${id} mise à jour: ${status}`);
        return data;
    },

    // Corriger le texte d une suggestion. Les joueurs la tapent au clavier
    // en pleine partie : « SHINSEKAI YORI » arrive aussi bien en
    // « shinsekai yory ». On corrige AVANT d accepter, sinon la faute reste
    // dans la liste des acceptees — celle qu on recopie ensuite a la main
    // dans bombdata.json.
    async updateSuggestionTexte(id, { characterName, anime }) {
        const champs = { updated_at: new Date().toISOString() };
        if (typeof characterName === 'string') champs.character_name = characterName;
        if (typeof anime === 'string') champs.anime = anime;

        const { data, error } = await supabase
            .from('bombanime_suggestions')
            .update(champs)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        console.log(`✏️ Suggestion ${id} corrigée : ${champs.character_name || ''}`);
        return data;
    },

    async deleteSuggestion(id) {
        const { error } = await supabase
            .from('bombanime_suggestions')
            .delete()
            .eq('id', id);

        if (error) throw error;
        console.log(`🗑️ Suggestion ${id} supprimée`);
    },

    async getSuggestionsCount() {
        const { data, error } = await supabase
            .from('bombanime_suggestions')
            .select('status');

        if (error) throw error;

        const counts = {
            total: data.length,
            pending: data.filter(s => s.status === 'pending').length,
            approved: data.filter(s => s.status === 'approved').length,
            rejected: data.filter(s => s.status === 'rejected').length
        };

        return counts;
    }
};


// 🔥 HELPER: Définir l'ordre de fallback selon la difficulté
function getFallbackDifficulties(difficulty) {
    const difficultyLevels = ['veryeasy', 'easy', 'medium', 'hard', 'veryhard', 'extreme'];
    const currentIndex = difficultyLevels.indexOf(difficulty);

    if (currentIndex === -1) return difficultyLevels; // Si difficulté invalide, essayer toutes

    // 🔥 Stratégie: essayer les difficultés proches d'abord, puis s'éloigner
    const fallback = [];

    // Essayer la difficulté juste en dessous
    if (currentIndex > 0) {
        fallback.push(difficultyLevels[currentIndex - 1]);
    }

    // Essayer la difficulté juste au dessus
    if (currentIndex < difficultyLevels.length - 1) {
        fallback.push(difficultyLevels[currentIndex + 1]);
    }

    // Puis essayer toutes les autres par ordre décroissant de proximité
    let offset = 2;
    while (fallback.length < difficultyLevels.length - 1) {
        if (currentIndex - offset >= 0) {
            fallback.push(difficultyLevels[currentIndex - offset]);
        }
        if (currentIndex + offset < difficultyLevels.length) {
            fallback.push(difficultyLevels[currentIndex + offset]);
        }
        offset++;
    }

    return fallback;
};

// ════════════════════════════════════════════════════════════
// ✅❌ LA BANQUE DES VRAI / FAUX — le mode Choice
// ════════════════════════════════════════════════════════════
// ⚠️ EN MÉMOIRE, comme celle du quiz, et pour la même raison : une
// requête par question et par salon ne tenait pas à plusieurs parties.
// Ici c'est pire — une manche de Choice dure huit secondes, et toute la
// salle attend la question suivante.
//
// ⚠️ La table peut ne pas exister (docs/choice-questions.sql s'exécute à
// la main). On rend alors une banque VIDE et on le dit une fois : le
// serveur doit démarrer même si personne n'a encore lancé le SQL.
let banqueVF = null;
let banqueVFChargeeA = 0;
let chargementVF = null;
let banqueVFAbsente = false;

async function chargerBanqueVF(supabase) {
    try {
        banqueVF = await toutesLesLignes(() => supabase.from('choice_questions').select('*'));
        banqueVFAbsente = false;
        console.log(`✅❌ Banque vrai/faux chargée : ${banqueVF.length} énoncés`);
    } catch (e) {
        banqueVF = [];
        if (!banqueVFAbsente) {
            banqueVFAbsente = true;
            console.log('✅❌ Banque vrai/faux indisponible (' + (e.message || e)
                + ') — le mode Choice refusera de démarrer.');
        }
    }
    banqueVFChargeeA = Date.now();
    return banqueVF;
}

async function assurerBanqueVF(supabase) {
    if (banqueVF && Date.now() - banqueVFChargeeA < BANQUE_TTL) return banqueVF;
    if (!chargementVF) {
        chargementVF = chargerBanqueVF(supabase).finally(() => { chargementVF = null; });
    }
    return chargementVF;
}

// Le back-office vient d'ajouter ou de retirer un énoncé.
function invaliderBanqueVF() { banqueVFChargeeA = 0; }

module.exports = {
    toutesLesLignes, supabase, db, SERIES_FILTERS, getFilterSeries, invaliderBanque,
    assurerBanqueVF, invaliderBanqueVF };
