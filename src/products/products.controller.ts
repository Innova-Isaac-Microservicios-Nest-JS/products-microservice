import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Controller()
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @MessagePattern('products.create')
  create(@Payload() createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
  }

  @MessagePattern('products.findAll')
  findAll() {
    return this.productsService.findAll();
  }

  @MessagePattern('products.findOne')
  findOne(@Payload() id: string) {
    return this.productsService.findOne(id);
  }

  @MessagePattern('products.update')
  update(@Payload() updateProductDto: UpdateProductDto) {
    return this.productsService.update(
      /*updateProductDto.id, */ updateProductDto,
    );
  }

  @MessagePattern('products.remove')
  remove(@Payload() id: string) {
    return this.productsService.remove(id);
  }

  @MessagePattern('products.validateProductsIds')
  validateProductsId(@Payload() productsIds: string[]) {
    return this.productsService.validateProductsIds(productsIds);
  }

  @MessagePattern('products.updateProductsStock')
  updateProductsStock(
    @Payload() productItems: { productId: string; quantity: number }[],
  ) {
    return this.productsService.updateProductsStock(productItems);
  }
}
