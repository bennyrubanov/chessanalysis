import { Piece, PrettyMove, Chess} from '../chess';
import type { GameHistory, Metric } from './metric';

export class MetadataMetric implements Metric {
  // priority stats
  chess: Chess;
  numberGamesAnalyzed: number;
  averagePlayerRating: number;
  averageRatingDiff: number;
  largestRatingDiff: number;
  largestRatingDiffGame: string[];
  mostGamesPlayed: number;
  playerMostGames: string[];
  blackWins: number;
  whiteWins: number;
  ties: number;
  openings: 
  { [opening: string]: 
    { appearances: number, 
      blackWins: number, 
      whiteWins: number, 
      ties: number,
      whiteToBlackWinRatio: number }
  };
  bongcloud: number;

  gameTypeStats: {
    numberUltraBulletGames: number;
    numberBulletGames: number;
    numberBlitzGames: number;
    numberRapidGames: number;
    numberClassicalGames: number;
    numberOtherGames: number;
  };
  gameTimeControlStats: {
    [timeControl: string]: number;
  };
  gameEndings: {
    [gameEnding: string]: number;
  };

  // helping variables
  totalPlayerRating: number;
  totalPlayerRatingDiff: number;
  playerGameStats: {
    [player: string]: number;
  };
  numberGamesAnalyzedForRatings: number; // some games have missing rating data, so will decrement this number when calculating average ratings when ratings are missing

  constructor(chess) {
    this.clear();
    this.chess = chess;
  }

  logResults?(): void {
    // Dataset Facts
    console.log('Dataset Facts:');
    console.log(`Number of games analyzed: ${this.numberGamesAnalyzed}`);
    console.log(`Average player rating: ${this.averagePlayerRating}`);
    console.log(
      `Average player rating differential: ${this.averageRatingDiff}`
    );
    console.log(
      `Largest player rating differential: ${this.largestRatingDiff}`
    );
    console.log(
      `Game with largest player rating differential: ${this.largestRatingDiffGame}`
    );
    console.log(
      `Most games played by a single player in the dataset: ${this.mostGamesPlayed}`
    );
    console.log(`Player with most games played: ${this.playerMostGames}`);
    console.log('Number of games played by time control type: '),
      console.table(this.gameTypeStats);

    // only log gameTimeControlStats and openings tables if the object as appeared more than 5% of the total games analyzed (otherwise the tables are massive)
    // Number of games played by time control type
    console.log('Number of games played by time control type:');
    const filteredTimeControlStats = Object.fromEntries(
      Object.entries(this.gameTimeControlStats)
        .filter(([_, count]) => count / this.numberGamesAnalyzed > 0.05)
    );
    console.table(filteredTimeControlStats);
    // Openings by number of times they appear and their win rates
    console.log('Openings by number of times they appear and their win rates:');
    const filteredOpenings = Object.fromEntries(
      Object.entries(this.openings)
        .filter(([_, data]) => data.appearances / this.numberGamesAnalyzed > 0.05)
    );
    console.table(filteredOpenings);

    // console.log('Number of games played by time control quantity: '),
    // console.table(this.gameTimeControlStats);
    // console.log('Openings by number of times they appear and their win rates: '),
    // console.table(this.openings);

    console.log('Number of times bongcloud appeared: ', this.bongcloud)
    console.log('\n')

    console.log('Game Endings: '),
      console.table(this.gameEndings);
  }

  // Reset the maps used to track metrics
  clear(): void {
    this.numberGamesAnalyzed = 0;
    this.averagePlayerRating = 0;
    this.averageRatingDiff = 0;
    this.largestRatingDiff = 0;
    this.largestRatingDiffGame = [];
    this.mostGamesPlayed = 0;
    this.playerMostGames = [];
    this.gameTypeStats = {
      numberUltraBulletGames: 0,
      numberBulletGames: 0,
      numberBlitzGames: 0,
      numberRapidGames: 0,
      numberClassicalGames: 0,
      numberOtherGames: 0,
    };
    this.gameTimeControlStats = {};
    this.openings = {};
    this.bongcloud = 0;
    this.gameEndings = {};

    // helping variables
    this.totalPlayerRating = 0;
    this.totalPlayerRatingDiff = 0;
    this.playerGameStats = Object.create(null);
    this.whiteWins = this.blackWins = this.ties = 0;
    this.numberGamesAnalyzedForRatings = 0;
  }

  processGame(
    game: GameHistory,
    metadata?: string[],
    opening?: string,
  ) {
    // Update the gameTimeControlStats based on the time control of the game
    const timeControl = metadata?.find((data) =>
      data.startsWith('[TimeControl')
    );
    if (timeControl && timeControl.trim() !== '') {
      const parts = timeControl.split(' ');
      // Ensure there is a part after the split and it's not just an empty string
      if (parts.length > 1 && parts[1].trim() !== '') {
        const timeControlQuantity = parts[1];
        if (this.gameTimeControlStats[timeControlQuantity]) {
          this.gameTimeControlStats[timeControlQuantity]++;
        } else {
          this.gameTimeControlStats[timeControlQuantity] = 1;
        }
      }
    }

    // Identify the time control type from the metadata and update gameTypeStats
    const gameType = metadata?.find((data) => data.startsWith('[Event'));
    if (gameType && gameType.trim() !== '') {
      if (gameType.includes('UltraBullet')) {
        this.gameTypeStats.numberUltraBulletGames++;
      } else if (gameType.includes('Bullet')) {
        this.gameTypeStats.numberBulletGames++;
      } else if (gameType.includes('Blitz')) {
        this.gameTypeStats.numberBlitzGames++;
      } else if (gameType.includes('Rapid')) {
        this.gameTypeStats.numberRapidGames++;
      } else if (gameType.includes('Classical')) {
        this.gameTypeStats.numberClassicalGames++;
      } else {
        this.gameTypeStats.numberOtherGames++;
      }
    }

    // Calculate average player rating (first, find the totalPlayerRating)
    const whiteRating = parseInt(
      metadata
        ?.find((data) => data.startsWith('[WhiteElo'))
        ?.replace(/"/g, '')
        .split(' ')[1]
    );
    const blackRating = parseInt(
      metadata
        ?.find((data) => data.startsWith('[BlackElo'))
        ?.replace(/"/g, '')
        .split(' ')[1]
    );
    // only add data if data is not NaN
    if (!isNaN(whiteRating) && !isNaN(blackRating)) {
      this.totalPlayerRating += whiteRating + blackRating;
      this.numberGamesAnalyzedForRatings++;

      // Calculate the player rating diffs
      let ratingDiff = Math.abs(whiteRating - blackRating);
      this.totalPlayerRatingDiff += ratingDiff;

      // Check if this game has the largest rating differential
      if (ratingDiff > this.largestRatingDiff) {
        this.largestRatingDiff = ratingDiff;
        this.largestRatingDiffGame = [
          metadata?.find((data) => data.startsWith('[Site')) || ''];
      } else if (ratingDiff === this.largestRatingDiff) {
        this.largestRatingDiffGame.push(
          metadata?.find((data) => data.startsWith('[Site')) || ''); // tie, add to array
      }
    }

    // helping variables to identify the player with the most games played in the data set
    // populate playerGameStats with the number of games each player has played (regardless if they played black or white)
    const whitePlayer = metadata?.find((data) => data.startsWith('[White "'));
    const blackPlayer = metadata?.find((data) => data.startsWith('[Black "'));
    const whiteUsername = whitePlayer?.split('"')[1];
    const blackUsername = blackPlayer?.split('"')[1];

    if (whiteUsername) {
      this.playerGameStats[whiteUsername] =
        (this.playerGameStats[whiteUsername] || 0) + 1;
    }
    if (blackUsername) {
      this.playerGameStats[blackUsername] =
        (this.playerGameStats[blackUsername] || 0) + 1;
    }

    // black vs white wins
    let result = metadata.find(item => item.startsWith('[Result'));

    if (result === '[Result "1-0"]') {
      this.whiteWins++;
    } else if (result === '[Result "0-1"]') {
      this.blackWins++;
    } else if (result === '[Result "1/2-1/2"]') {
      this.ties++;
    } else {
      console.log('Invalid result');
    }

    if(opening) {
      if (opening.toLowerCase() == "bongcloud attack") {
        this.bongcloud++;
      }

      // add opening to openings object
      if (this.openings[opening]) {
        this.openings[opening].appearances++;
        switch(result) {
          case '[Result "1-0"]':
            this.openings[opening].whiteWins++;
            break;
          case '[Result "0-1"]':
            this.openings[opening].blackWins++;
            break;
          case '[Result "1/2-1/2"]':
            this.openings[opening].whiteWins += 0.5;
            this.openings[opening].blackWins += 0.5;
            this.openings[opening].ties++;
            break;
        }
        this.openings[opening].whiteToBlackWinRatio = this.openings[opening].whiteWins / this.openings[opening].blackWins;
      } else {
        let blackWins, whiteWins, ties, whiteToBlackWinRatio;

        switch(result) {
          case '[Result "0-1"]':
            blackWins = 1;
            whiteWins = 0;
            ties = 0;
            whiteToBlackWinRatio = 0;
            break;
          case '[Result "1-0"]':
            blackWins = 0;
            whiteWins = 1;
            ties = 0;
            whiteToBlackWinRatio = Infinity;
            break;
          case '[Result "1/2-1/2"]':
            blackWins = 0.5;
            whiteWins = 0.5;
            ties = 1;
            whiteToBlackWinRatio = 1;
            break;
          default:
            blackWins = 0;
            whiteWins = 0;
            ties = 0;
            whiteToBlackWinRatio = 0;
        }

        this.openings[opening] = {
          appearances: 1,
          blackWins: blackWins,
          whiteWins: whiteWins,
          ties: ties,
          whiteToBlackWinRatio: whiteToBlackWinRatio,
        };
      }
    }

    // One bucket per game. Eligibility in the final position cannot prove a claim.
    const termination = metadata.find(item => item.startsWith('[Termination'));
    const draw = result === '[Result "1/2-1/2"]';
    let ending = 'other';
    if (termination === '[Termination "Time forfeit"]') {
      ending = draw ? 'timeout draw' : 'time out';
    } else if (draw) {
      if (metadata.includes('[DrawReason "agreement"]')) ending = 'draw by agreement';
      else if (this.chess.isStalemate()) ending = 'stalemate';
      else if (this.chess.isInsufficientMaterial()) ending = 'insufficient material';
      else ending = this.chess.finalDrawCondition() ?? 'unspecified draw';
    } else if (termination === '[Termination "Normal"]') {
      ending = game[game.length - 1].move.originalString.includes('#') ? 'checkmate' : 'resignation';
    }
    if (ending) this.gameEndings[ending] = (this.gameEndings[ending] || 0) + 1;

    // Increment the number of games analyzed
    this.numberGamesAnalyzed++;
  }

  // Aggregate the results of the metric
  aggregate() {
    // Calculate the average player rating after each game
    // 2 players per game, so need to divide by two given that the totalPlayerRating adds all ratings up from both players
    this.averagePlayerRating =
      this.numberGamesAnalyzedForRatings ? this.totalPlayerRating / (this.numberGamesAnalyzedForRatings * 2) : 0;

    // Calculate the average player rating diff
    this.averageRatingDiff =
      this.numberGamesAnalyzedForRatings ? this.totalPlayerRatingDiff / this.numberGamesAnalyzedForRatings : 0;

    // Calculate the player with the most games played
    let maxGames = 0;
    let playerMostGames = [];
    for (const player in this.playerGameStats) {
      if (this.playerGameStats[player] > maxGames) {
        maxGames = this.playerGameStats[player];
        playerMostGames = [player];
      } else if (this.playerGameStats[player] === maxGames) {
        playerMostGames.push(player);
      }
    }
    this.mostGamesPlayed = maxGames;
    this.playerMostGames = playerMostGames;

    // sort gameTypeStats from greatest to least by number of times they appear
    const sortedGameTypeStats = Object.entries(this.gameTypeStats).sort((a, b) => b[1] - a[1]);
    const sortedGameTypeStatsObj = Object.fromEntries(sortedGameTypeStats);
    this.gameTypeStats = sortedGameTypeStatsObj as {
      numberUltraBulletGames: number;
      numberBulletGames: number;
      numberBlitzGames: number;
      numberRapidGames: number;
      numberClassicalGames: number;
      numberOtherGames: number;
    };
    
    // sort gameTimeControlStats from greatest to least by number of times they appear
    const sortedGameTimeControlStats = Object.entries(this.gameTimeControlStats).sort((a, b) => b[1] - a[1]);
    const sortedGameTimeControlStatsObj = Object.fromEntries(sortedGameTimeControlStats);
    this.gameTimeControlStats = sortedGameTimeControlStatsObj;

    // sort the openings from greatest to least by number of times they appear
    const sortedOpenings = Object.entries(this.openings).sort((a, b) => b[1].whiteToBlackWinRatio - a[1].whiteToBlackWinRatio);
    const sortedOpeningsObj = Object.fromEntries(sortedOpenings);
    this.openings = sortedOpeningsObj;

    return {
      ratingSum: this.totalPlayerRating,
      ratingDiffSum: this.totalPlayerRatingDiff,
      averagePlayerRating: this.averagePlayerRating,
      averageRatingDiff: this.averageRatingDiff,
      largestRatingDiff: this.largestRatingDiff,
      largestRatingDiffGame: this.largestRatingDiffGame,
      // Merge counts across partitions before selecting leaders. Omit from saved pages.
      playerCounts: Object.entries(this.playerGameStats),
      mostGamesPlayed: maxGames,
      playerMostGames: playerMostGames,
      gameTypeStats: this.gameTypeStats,
      gameTimeControlStats: this.gameTimeControlStats,
      openings: this.openings,
      bongcloudAppearances: this.bongcloud,
      gameEndings: this.gameEndings,
      numberGamesAnalyzedForRatings: this.numberGamesAnalyzedForRatings,
    };
  }
}