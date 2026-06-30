/*
  Warnings:

  - You are about to drop the column `URL_GAMBAR` on the `KATEGORI` table. All the data in the column will be lost.

*/
BEGIN TRY

BEGIN TRAN;

-- AlterTable
ALTER TABLE [dbo].[KATEGORI] DROP COLUMN [URL_GAMBAR];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
