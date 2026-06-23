/*
  Warnings:

  - You are about to drop the `KERANJANG` table. If the table is not empty, all the data it contains will be lost.

*/
BEGIN TRY

BEGIN TRAN;

-- DropForeignKey
ALTER TABLE [dbo].[KERANJANG] DROP CONSTRAINT [KERANJANG_ID_KATEGORI_KODE_PRODUK_fkey];

-- DropForeignKey
ALTER TABLE [dbo].[KERANJANG] DROP CONSTRAINT [KERANJANG_ID_USER_fkey];

-- DropTable
DROP TABLE [dbo].[KERANJANG];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
