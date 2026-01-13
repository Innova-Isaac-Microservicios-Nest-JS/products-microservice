import { Injectable } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { RpcException } from '@nestjs/microservices';

@Injectable()
export class ProductsService {
  constructor(private readonly prismaService: PrismaService) {}

  private getConstraintFields(error: any): string[] {
    if (error.meta?.target) {
      return Array.isArray(error.meta.target)
        ? error.meta.target
        : [error.meta.target];
    }

    if (error.meta?.driverAdapterError?.cause?.constraint?.fields) {
      return error.meta.driverAdapterError.cause.constraint.fields;
    }

    return [];
  }

  async create(createProductDto: CreateProductDto) {
    try {
      const slug = createProductDto.name
        .toLowerCase()
        .replace(/ /g, '-')
        .replace(/[^\w-]+/g, '');

      await this.prismaService.product.create({
        data: {
          ...createProductDto,
          slug,
        },
      });

      return {
        message: `Producto ${createProductDto.name} creado exitosamente`,
      };
    } catch (error) {
      console.log('Error en create:', JSON.stringify(error, null, 2));

      // Verifica si es un error de Prisma con código P2002 (unique constraint)
      if (error.code === 'P2002') {
        // Obtén los campos de la violación de constraint de manera segura
        const fields = this.getConstraintFields(error);

        // Verifica si el campo 'slug' está involucrado
        if (Array.isArray(fields) && fields.includes('slug')) {
          throw new RpcException({
            statusCode: 400,
            message: 'El producto con este nombre ya existe',
          });
        }

        // Si es otro campo único
        throw new RpcException({
          statusCode: 400,
          message: `Ya existe un registro con estos datos únicos: ${Array.isArray(fields) ? fields.join(', ') : 'campo desconocido'}`,
        });
      }

      // Para cualquier otro error
      throw new RpcException({
        statusCode: 500,
        message: 'Error al crear el producto',
      });
    }
  }

  async findAll() {
    try {
      const products = await this.prismaService.product.findMany();
      return { products };
    } catch (error) {
      console.log('Error en findAll:', JSON.stringify(error, null, 2));

      throw new RpcException({
        statusCode: 500,
        message: 'Error al obtener los productos',
      });
    }
  }

  async findOne(id: string) {
    try {
      const productExists = await this.prismaService.product.findUnique({
        where: {
          id: id,
        },
      });

      if (!productExists) {
        throw new RpcException({
          statusCode: 404,
          message: 'No se encontró el producto con el ID proporcionado',
        });
      }

      return { product: productExists };
    } catch (error) {
      // Si ya es un RpcException, la relanzamos
      if (error instanceof RpcException) {
        throw error;
      }

      console.log('Error en findOne:', JSON.stringify(error, null, 2));

      throw new RpcException({
        statusCode: 500,
        message: 'Error al buscar el producto',
      });
    }
  }

  async update(updateProductDto: UpdateProductDto) {
    try {
      await this.findOne(updateProductDto.id);

      // Si updateProductDto.name existe, regenerar el slug
      const dataToUpdate = { ...updateProductDto };
      if (updateProductDto.name) {
        const slug = updateProductDto.name
          .toLowerCase()
          .replace(/ /g, '-')
          .replace(/[^\w-]+/g, '');
        dataToUpdate['slug'] = slug;
      }

      await this.prismaService.product.update({
        where: {
          id: updateProductDto.id,
        },
        data: dataToUpdate,
      });

      return {
        message: `Producto con el id: ${updateProductDto.id} actualizado correctamente`,
      };
    } catch (error) {
      // Si ya es un RpcException (del findOne), la relanzamos
      if (error instanceof RpcException) {
        throw error;
      }

      console.log('Error en update:', JSON.stringify(error, null, 2));

      // Error de constraint único (P2002)
      if (error.code === 'P2002') {
        const fields = this.getConstraintFields(error);

        if (Array.isArray(fields) && fields.includes('slug')) {
          throw new RpcException({
            statusCode: 400,
            message: 'Ya existe otro producto con este nombre',
          });
        }

        throw new RpcException({
          statusCode: 400,
          message: `Ya existe un registro con estos datos únicos: ${Array.isArray(fields) ? fields.join(', ') : 'campo desconocido'}`,
        });
      }

      // Error de registro no encontrado (P2025)
      if (error.code === 'P2025') {
        throw new RpcException({
          statusCode: 404,
          message: 'Producto no encontrado',
        });
      }

      throw new RpcException({
        statusCode: 500,
        message: 'Error al actualizar el producto',
      });
    }
  }

  async remove(id: string) {
    try {
      await this.findOne(id);

      await this.prismaService.product.delete({
        where: {
          id: id,
        },
      });

      return {
        message: `Producto con el id: ${id} eliminado correctamente`,
      };
    } catch (error) {
      // Si ya es un RpcException (del findOne), la relanzamos
      if (error instanceof RpcException) {
        throw error;
      }

      console.log('Error en remove:', JSON.stringify(error, null, 2));

      // Error de registro no encontrado (P2025)
      if (error.code === 'P2025') {
        throw new RpcException({
          statusCode: 404,
          message: 'Producto no encontrado',
        });
      }

      // Error de restricción de foreign key (P2003)
      if (error.code === 'P2003') {
        throw new RpcException({
          statusCode: 400,
          message:
            'No se puede eliminar el producto porque está relacionado con otros registros',
        });
      }

      throw new RpcException({
        statusCode: 500,
        message: 'Error al eliminar el producto',
      });
    }
  }

  async validateProductsIds(productsIds: string[]) {
    const ids = Array.from(new Set(productsIds));

    const products = await this.prismaService.product.findMany({
      where: {
        id: {
          in: ids,
        },
      },
    });

    if (productsIds.length !== products.length) {
      throw new RpcException({
        statusCode: 400,
        message: `Algunos productos no existen
        \n${
          products.length > 0
            ? `Productos existentes:
              ${products
                .map((p, i) => {
                  return `\n${i}. ${p.name} (Id: ${p.id})`;
                })
                .join()}`
            : ''
        }`,
      });
    }

    return products;
  }

  async updateProductsStock(
    orderItems: { productId: string; quantity: number }[],
  ) {
    const productsIds = orderItems.map((item) => item.productId);
    const ids = Array.from(new Set(productsIds));

    const products = await this.prismaService.product.findMany({
      where: {
        id: {
          in: ids,
        },
      },
    });

    // Crear un Map para búsqueda rápida por ID
    const productsMap = new Map(products.map((p) => [p.id, p]));

    // products.map((product, index) => {
    //   if (product.stock < orderItems[index].quantity) {
    //     throw new RpcException({
    //       statusCode: 400,
    //       message: `No hay suficiente stock del producto ${product.name}`,
    //     });
    //   }
    // });

    for (const item of orderItems) {
      const product = productsMap.get(item.productId);

      if (!product) {
        throw new RpcException({
          statusCode: 400,
          message: `Producto con ID ${item.productId} no encontrado`,
        });
      }

      if (product.stock < item.quantity) {
        throw new RpcException({
          statusCode: 400,
          message: `No hay suficiente stock del producto ${product.name}`,
        });
      }
    }

    // products.map(async (product, index) => {
    //   const newStock = product.stock - orderItems[index].quantity;

    //   await this.prismaService.product.update({
    //     where: {
    //       id: product.id,
    //     },
    //     data: {
    //       stock: newStock,
    //     },
    //   });
    // });

    // Actualizar stock
    const updatePromises = orderItems.map(async (item) => {
      const product = productsMap.get(item.productId);

      if (!product) {
        throw new RpcException({
          statusCode: 400,
          message: `Producto con ID ${item.productId} no encontrado`,
        });
      }

      const newStock = product.stock - item.quantity;

      return this.prismaService.product.update({
        where: {
          id: item.productId,
        },
        data: {
          stock: newStock,
        },
      });
    });

    await Promise.all(updatePromises);

    return true;
  }
}
