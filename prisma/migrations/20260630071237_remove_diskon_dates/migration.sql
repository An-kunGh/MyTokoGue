/*
  Warnings:

  - You are about to drop the column `TANGGAL_AKHIR` on the `DISKON` table. All the data in the column will be lost.
  - You are about to drop the column `TANGGAL_MULAI` on the `DISKON` table. All the data in the column will be lost.

*/
BEGIN TRY

BEGIN TRAN;

-- AlterTable
ALTER TABLE [dbo].[DISKON] DROP COLUMN [TANGGAL_AKHIR],
[TANGGAL_MULAI];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
