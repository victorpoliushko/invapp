import { Controller, Get, ParseIntPipe, Query } from '@nestjs/common';
import { AssetsService } from './assets.service';
import { AssetDto } from './dto/Asset.dto';
import { PaginationDTO } from './dto/pagination.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { PriceThrottle, SearchThrottle } from '../common/throttle';

@Controller('assets')
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {};

  @Roles('ADMIN')
  @Get('test-finnhub')
  async testFinhub(@Query('symbol') symbol: string) {
    return this.assetsService.testFinnhub(symbol);
  }

  @PriceThrottle()
  @Get('price')
  async getSharePrice(@Query('asset') asset: string): Promise<{price: number}> {
    const price = await this.assetsService.getSharePrice(asset);
    return { price };
  }

  @Get()
  async getAllAssets(@Query() paginationDTO: PaginationDTO): Promise<AssetDto[]> {
    return await this.assetsService.getAssets(paginationDTO);
  }

  // Downloads every US symbol from Finnhub and writes them all to the DB.
  @Roles('ADMIN')
  @Get('save-assets')
  async getAndStoreAssets(): Promise<any> {
    return await this.assetsService.fetchAndStoreAssets();
  }

  @Get('market-summary')
  getMarketSummary() {
    return this.assetsService.getMarketSummary();
  }

  @SearchThrottle()
  @Get('search')
  async searchAsset(@Query('q') query: string) {
    return this.assetsService.findAssetInAPI(query);
  }

  @SearchThrottle()
  @Get('search-crypto')
  async searchCrypto(@Query('q') query: string) {
    return this.assetsService.searchCrypto(query);
  }

}
