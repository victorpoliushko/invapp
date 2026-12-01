import { HttpService } from '@nestjs/axios';
import { HttpException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { lastValueFrom } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { Asset, DataSource } from '@prisma/client';
import { CreateAssetDto, AssetDto, UpdateAssetDto } from './dto/Asset.dto';
import { getReasonPhrase, StatusCodes } from 'http-status-codes';
import { PaginationDTO } from './dto/pagination.dto';
import { v4 as uuidv4 } from 'uuid';
import * as finnhub from 'finnhub';
import { InFlight, TtlCache } from '../common/ttl-cache';

const PRICE_TTL_MS = 60 * 60 * 1000;
// Unknown tickers and upstream failures are retried at most this often.
const MISS_TTL_MS = 10 * 60 * 1000;
const SEARCH_TTL_MS = 60 * 60 * 1000;
const MAX_QUERY_LENGTH = 40;
const TICKER_PATTERN = /^[A-Z0-9.\-:^=]{1,20}$/;
const MAX_PAGE_SIZE = 100;

@Injectable()
export class AssetsService {
  constructor(
    private configService: ConfigService,
    private httpService: HttpService,
    private prismaService: PrismaService,
  ) {}

  // One upstream call per ticker per PRICE_TTL_MS, shared by every user:
  // memory cache -> DB cache (survives restarts) -> Finnhub/CoinGecko.
  private priceCache = new TtlCache<number>(5000);
  private priceRequests = new InFlight<number>();
  private searchCache = new TtlCache<unknown[]>(1000);
  private searchRequests = new InFlight<unknown[]>();

  async getSharePrice(asset: string): Promise<number> {
    const symbol = (asset ?? '').trim().toUpperCase();
    if (!TICKER_PATTERN.test(symbol)) return 0;
    const cached = this.priceCache.get(symbol);
    if (cached !== undefined) return cached;
    return this.priceRequests.run(symbol, async () => {
      const price = await this.fetchSharePrice(symbol);
      this.priceCache.set(symbol, price.value, price.ttlMs);
      return price.value;
    });
  }

  private async fetchSharePrice(symbol: string): Promise<{ value: number; ttlMs: number }> {
    const existing = await this.prismaService.asset.findUnique({ where: { ticker: symbol } });
    if (existing?.currentPrice != null && existing.priceUpdatedAt) {
      const age = Date.now() - existing.priceUpdatedAt.getTime();
      if (age < PRICE_TTL_MS) return { value: existing.currentPrice, ttlMs: PRICE_TTL_MS - age };
    }
    const price = await this.fetchUpstreamPrice(symbol, existing);
    return price > 0 ? { value: price, ttlMs: PRICE_TTL_MS } : { value: existing?.currentPrice ?? 0, ttlMs: MISS_TTL_MS };
  }

  private async fetchUpstreamPrice(symbol: string, existing: Asset | null): Promise<number> {
    if (existing?.dataSource === 'COINGECKO' && existing.coingeckoId) {
      return this.getCryptoPrice(existing.coingeckoId, symbol);
    }

    try {
      const apikey = this.configService.get<string>('FINNHUB_API_KEY');
      const quoteUrl = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${apikey}`;

      const response = await lastValueFrom(this.httpService.get(quoteUrl));
      const price = response.data?.c;

      if (!price) return 0;

      if (existing) {
        await this.prismaService.asset.update({
          where: { ticker: symbol },
          data: { currentPrice: price, priceUpdatedAt: new Date() },
        });
      }

      return price;
    } catch (error) {
      console.error(`API error for ${symbol}:`, error.message);
      return 0;
    }
  }

  async getCryptoPrice(coingeckoId: string, ticker: string): Promise<number> {
    try {
      const coingeckoApiKey = this.configService.get<string>('COINGECKO_API_KEY');
      const url = `https://api.coingecko.com/api/v3/simple/price?ids=${coingeckoId}&vs_currencies=usd`;
      const response = await lastValueFrom(
        this.httpService.get(url, { headers: { 'x-cg-demo-api-key': coingeckoApiKey } }),
      );
      const price: number = response.data?.[coingeckoId]?.usd;

      if (!price) return 0;

      await this.prismaService.asset.update({
        where: { ticker: ticker.toUpperCase() },
        data: { currentPrice: price, priceUpdatedAt: new Date() },
      });

      return price;
    } catch (error) {
      console.error(`CoinGecko price error for ${coingeckoId}:`, error.message);
      const existing = await this.prismaService.asset.findUnique({ where: { ticker: ticker.toUpperCase() } });
      return existing?.currentPrice ?? 0;
    }
  }

async testFinnhub(symbol: string) {
  const finnhub_api_key = this.configService.get<string>('FINNHUB_API_KEY');
const url = `https://finnhub.io/api/v1//quote?symbol=${symbol}&token=${finnhub_api_key}`;
const response = await lastValueFrom(this.httpService.get(url));
return response.data;
}

  async findAssetByName(ticker: string): Promise<AssetDto> {
    return await this.prismaService.asset.findFirst({ where: { ticker } });
  }

  async getAssets(paginationDTO: PaginationDTO): Promise<AssetDto[]> {
    return await this.prismaService.asset.findMany({
      take: Math.min(paginationDTO.limit ?? MAX_PAGE_SIZE, MAX_PAGE_SIZE),
      skip: paginationDTO.offset,
    });
  }

  async createAsset(input: CreateAssetDto): Promise<Asset> {
    const id = uuidv4();
    return await this.prismaService.asset.create({
      data: {
        id,
        ticker: input.ticker,
        name: input.name,
        type: input.type,
        exchange: input.exchange,
        dataSource: input.dataSource,
        coingeckoId: input.coingeckoId,
      },
    });
  }

  async updateAsset(input: UpdateAssetDto): Promise<Asset> {
    return await this.prismaService.asset.update({
      where: input.id ? { id: input.id } : { ticker: input.ticker },
      data: input,
    });
  }

  async fetchAndStoreAssets() {
    try {
      const apikey = this.configService.get<string>('FINNHUB_API_KEY');
      const url = `https://finnhub.io/api/v1/stock/symbol?exchange=US&token=${apikey}`;
      const response = await lastValueFrom(this.httpService.get(url));

      const finnhubData = (response.data || []).map((entry) => ({
        asset: entry.symbol,
        name: entry.description,
        exchange: entry.mic,
        type: entry.type,
        dataSource: DataSource.FINNHUB,
      }));

      await this.prismaService.asset.createMany({
        data: finnhubData,
        skipDuplicates: true,
      });

      console.log(`Fetched and stored ${finnhubData.length} assets.`);
    } catch (error) {
      console.error('Error fetching assets', error);
    } finally {
      await this.prismaService.$disconnect();
    }
  }

  async searchCrypto(query: string): Promise<{ id: string; symbol: string; name: string; thumb: string }[]> {
    return this.cachedSearch('crypto', query, () => this.searchCryptoUpstream(query));
  }

  private async searchCryptoUpstream(query: string): Promise<{ id: string; symbol: string; name: string; thumb: string }[]> {
    const coingeckoApiKey = this.configService.get<string>('COINGECKO_API_KEY');
    const url = `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(query)}`;
    const response = await lastValueFrom(
      this.httpService.get(url, { headers: { 'x-cg-demo-api-key': coingeckoApiKey } }),
    );
    const coins: any[] = response.data?.coins ?? [];
    return coins.slice(0, 10).map((c) => ({
      id: c.id,
      symbol: c.symbol.toUpperCase(),
      name: c.name,
      thumb: c.thumb,
    }));
  }

  async findAssetInAPI(asset: string): Promise<{ assetSymbol: string; name: string }[]> {
    return this.cachedSearch('stock', asset, () => this.findAssetUpstream(asset));
  }

  // Same query from any user within SEARCH_TTL_MS reuses the first answer.
  private async cachedSearch<T>(kind: string, query: string, fetch: () => Promise<T[]>): Promise<T[]> {
    const normalized = (query ?? '').trim().toLowerCase();
    if (!normalized || normalized.length > MAX_QUERY_LENGTH) return [];
    const key = `${kind}:${normalized}`;
    const cached = this.searchCache.get(key);
    if (cached) return cached as T[];
    return this.searchRequests.run(key, async () => {
      const results = await fetch();
      this.searchCache.set(key, results, SEARCH_TTL_MS);
      return results;
    }) as Promise<T[]>;
  }

  private async findAssetUpstream(asset: string): Promise<{ assetSymbol: string; name: string }[]> {
    try {
      const apikey = this.configService.get<string>('FINNHUB_API_KEY');
      const matchingUrl = `https://finnhub.io/api/v1/search?q=${encodeURIComponent(asset.trim())}&token=${apikey}`;

      const response = await lastValueFrom(this.httpService.get(matchingUrl));
      const matches = response.data?.result || [];

      return matches.map((m) => ({
        assetSymbol: m.symbol,
        name: m.description,
      }));
    } catch (error) {
      console.error('Error in find assets:', error.response?.data);
      throw new HttpException(
        getReasonPhrase(StatusCodes.INTERNAL_SERVER_ERROR),
        StatusCodes.INTERNAL_SERVER_ERROR,
      );
    }
  }

  private marketCache: { value: MarketQuote[]; fetchedAt: number } | null = null;

  async getMarketSummary(): Promise<MarketQuote[]> {
    if (this.marketCache && Date.now() - this.marketCache.fetchedAt < MARKET_CACHE_TTL_MS) {
      return this.marketCache.value;
    }

    const finnhubKey = this.configService.get<string>('FINNHUB_API_KEY');
    const coingeckoKey = this.configService.get<string>('COINGECKO_API_KEY');

    const stockQuote = async (symbol: string, title: string): Promise<MarketQuote | null> => {
      try {
        const { data } = await lastValueFrom(
          this.httpService.get(`https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${finnhubKey}`),
        );
        if (!data?.c) return null;
        return { symbol, title, price: data.c, change: data.d ?? 0, changePct: data.dp ?? 0 };
      } catch (error) {
        console.error(`Market quote error for ${symbol}:`, error.message);
        return null;
      }
    };

    const bitcoin = async (): Promise<MarketQuote | null> => {
      try {
        const { data } = await lastValueFrom(
          this.httpService.get(
            'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true',
            { headers: { 'x-cg-demo-api-key': coingeckoKey } },
          ),
        );
        const price = data?.bitcoin?.usd;
        const changePct = data?.bitcoin?.usd_24h_change ?? 0;
        if (!price) return null;
        const change = price - price / (1 + changePct / 100);
        return { symbol: 'BTC', title: 'Bitcoin', price, change, changePct };
      } catch (error) {
        console.error('Market quote error for BTC:', error.message);
        return null;
      }
    };

    const quotes = (
      await Promise.all([stockQuote('SPY', 'S&P 500'), stockQuote('DIA', 'Dow 30'), bitcoin()])
    ).filter((q): q is MarketQuote => q !== null);

    if (quotes.length > 0) this.marketCache = { value: quotes, fetchedAt: Date.now() };
    return quotes.length > 0 ? quotes : (this.marketCache?.value ?? []);
  }
}

export type MarketQuote = {
  symbol: string;
  title: string;
  price: number;
  change: number;
  changePct: number;
};

const MARKET_CACHE_TTL_MS = 60 * 1000;
