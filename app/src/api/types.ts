/** The parts of the 365 answers this app reads. The service is unofficial, so almost everything is optional. */
export type Named = { id: number; name: string };
export type Competitor = Named & {
  popularityRank?: number; shortName?: string; /** 2: a women's team. */ gender?: number; countryId?: number; sportId?: number; score?: number; isWinner?: boolean; /** Went through to the next round. */ isQualified?: boolean; toQualify?: boolean; redCards?: number; color?: string; awayColor?: string;
  nameForURL?: string; type?: number; mainCompetitionId?: number; lineups?: Lineups; recentGames?: Game[];
};
export type Competition = Named & { countryId: number; sportId: number; hasStandings?: boolean; hasStats?: boolean; hasHistory?: boolean; currentSeasonNum?: number; seasons?: { num: number; name: string }[]; popularityRank?: number; color?: string };
export type Country = Named & { isInternational?: boolean };
export type TvNetwork = Named & { countryId?: number; website?: string };
export type Stat = { type?: number; name: string; shortName?: string; value: string; isTop?: boolean; order?: number };
export type LineupMember = {
  id: number; status: number; position?: Named; formation?: Named; yardFormation?: { fieldLine?: number; fieldSide?: number };
  substitution?: { playerId: number; time: number; type: number }; ranking?: number; stats?: Stat[]; nationalId?: number; heatMap?: string;
  injury?: { reason?: string; expectedReturn?: string }; suspension?: { reason?: string };
};
export type Lineups = { status?: string; formation?: string; members?: LineupMember[] };
export type Member = { id: number; athleteId?: number; competitorId?: number; name: string; shortName?: string; jerseyNumber?: number };
export type GameEvent = {
  competitorId: number; /** The half. It and the minute are missing on a goal that was taken back. */ statusId?: number | null; order: number; gameTime: number; addedTime?: number; gameTimeDisplay?: string | null;
  playerId?: number; extraPlayers?: number[]; eventType: { id: number; name: string; subTypeName?: string };
};
export type Stage = { id: number; name: string; shortName?: string; homeCompetitorScore: number; awayCompetitorScore: number };
export type Shot = { competitorNum: number; time: string; playerId: number; line?: number; side?: number; xg?: string; bodyPart?: string; outcome?: Named };
export type KeyPlayer = { athleteId: number; name: string; shortName?: string; stats?: Stat[] };
export type Game = {
  id: number; sportId: number; competitionId: number; competitionDisplayName?: string; startTime: string; statusGroup: number; statusText: string;
  gameTime?: number; gameTimeDisplay?: string; preciseGameTime?: { minutes: number; seconds: number; autoProgress?: boolean }; roundNum?: number; roundName?: string; stageName?: string; homeCompetitor: Competitor; awayCompetitor: Competitor;
  hasTVNetworks?: boolean; tvNetworks?: TvNetwork[]; events?: GameEvent[]; stages?: Stage[]; members?: Member[]; hasStandings?: boolean; hasStats?: boolean; hasLineups?: boolean;
  venue?: { name?: string; attendance?: number; capacity?: number }; officials?: (Named & { athleteId?: number })[]; hasTopTrends?: boolean; hasTrends?: boolean; hasNews?: boolean;
  promotedPredictions?: { predictions?: { title: string; totalVotes?: number; odds?: { options?: { num: number; vote?: { percentage?: number } }[] } ; options?: { num: number; vote?: { percentage?: number } }[] }[] };
  topPerformers?: { categories?: { name: string; homePlayer?: KeyPlayer; awayPlayer?: KeyPlayer }[] };
  chartEvents?: { events?: Shot[] }; actualPlayTime?: { actualTime?: { name: string; progress: number }; totalTime?: { name: string; progress: number } };
  h2hGames?: Game[]; aggregateText?: string; shortAggregateText?: string; winDescription?: string;
};
export type GamesAnswer = { games?: Game[]; competitions?: Competition[]; countries?: Country[]; paging?: { previousPage?: string; nextPage?: string } };
export type NewsAnswer = { news?: { title: string; url: string; image?: string; publishDate: string; sourceId?: number }[]; newsSources?: Named[] };
export type TeamStat = { id: number; name: string; categoryName?: string; categoryOrder?: number; order?: number; competitorId: number; value: string; markedTeam?: number; /** One of the few numbers shown first. */ isMajor?: boolean };
export type StandingRow = {
  competitor: Competitor; gamePlayed: number; gamesWon: number; gamesLost: number; gamesEven: number; for: number; against: number; ratio: number; points: number;
  pct?: string; position: number; /** 1: went up, -1: went down. */ trend?: number; groupNum?: number; destinationNum?: number; /** The game this team plays right now. */ liveGameId?: number;
  /** Newest first. */ recentForm?: number[]; nextMatch?: Game; hasPointsDeduction?: boolean;
  gamesBehind?: string; ppg?: number; oppg?: number; diff?: string; lastX?: string; formattedStrike?: string; homeRecord?: string; awayRecord?: string; groupRecord?: string; fatherGroupRecord?: string;
};
export type Standing = {
  competitionId: number; displayName?: string; rows?: StandingRow[]; groups?: { num: number; name: string }[]; destinations?: { num: number; name: string; color: string }[];
  headers?: { key: string; name: string; isMajor?: boolean }[]; filterTypes?: { type: number; name: string }[];
  pointsDeductions?: { competitorId: number; points: number; deductionText?: string }[]; competitionRules?: { title?: string; descriptions?: string[] };
};
export type Athlete = Named & {
  popularityRank?: number; shortName?: string; age?: number; jerseyNum?: number; height?: number; position?: Named; formationPosition?: Named; nationalityId?: number; nationalityName?: string;
  clubId?: number; clubName?: string; nationalTeamId?: number; sportId?: number; contractUntil?: string; shortBio?: string; nationalTeamStatsText?: string;
  playerDetails?: { title: string; value: string }[]; highlightStats?: { competitionId: number; name: string; stats: Stat[] }[];
  lastMatches?: { headers?: Stat[]; games?: { game: Game; played: boolean; relatedCompetitor: number; athleteStats?: { type: number; value: string }[] }[] };
  transfers?: { competitorId: number; date: string; transferTitle?: string; price?: string }[];
  trophies?: { categories?: { name: string; trophies: { competitionId: number; name: string; displayName?: string; count: number; stats?: { rows?: { title?: string; secondaryTitle?: string }[] } }[] }[] };
  careerStats?: { seasons?: { key: string; name: string; stats: { categories?: Named[]; tables?: CareerTable[]; legend?: { title: string }[] } }[] };
};
export type CareerTable = {
  columns: { num: number; name?: string; order?: number }[];
  rows: { entityId: number; title?: string; secondaryTitle?: string; values: { columnNum: number; value: string }[] }[];
};
export type AthleteAnswer = { athletes?: Athlete[]; competitors?: Competitor[]; competitions?: Competition[] };
export type SquadAnswer = { squads?: { competitorId: number; athletes?: Athlete[]; positions?: { id: number; name: string; title?: string; isStaff?: boolean }[] }[] };
export type LeadTable = {
  id: number; name: string; competitionId?: number; rows: { position?: number; secondaryStatName?: string; entity: Named & { competitorId?: number; shortName?: string; countryId?: number; positionName?: string }; stats: { typeId: number; value: string }[] }[];
};
export type StatsAnswer = { stats?: { athletesStats?: { tables?: LeadTable[] }; competitorsStats?: { tables?: LeadTable[] } }; competitors?: Competitor[]; competitions?: Competition[]; countries?: Country[] };
export type TransferAnswer = {
  transfers?: { id: number; origin: number; target: number; time: string; price?: string; athleteId: number; statusName?: string; isArrival?: boolean }[];
  athletes?: Athlete[]; competitors?: Competitor[];
};
export type SearchAnswer = { athletes?: Athlete[]; competitors?: Competitor[]; competitions?: Competition[]; countries?: Country[] };
/** Who won a competition, year by year. */
export type HistoryAnswer = { table?: { columns?: { num: number; name?: string }[]; rows?: { entityId?: number; title?: string; secondaryTitle?: string; values?: { columnNum: number; value: string }[] }[] }; competitors?: Competitor[] };
/** The best eleven of the last round. */
export type WeekAnswer = { teamOfTheWeek?: { key?: string; lineup?: { formation?: string; members?: (LineupMember & { athleteId?: number; competitorId?: number; name: string; shortName?: string })[] } }; teamOfTheWeekList?: { key: string; name: string }[] };
