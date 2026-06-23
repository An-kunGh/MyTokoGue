/*
  Warnings:

  - You are about to drop the column `DIS_ID_PESANAN` on the `PESANAN` table. All the data in the column will be lost.
  - You are about to drop the column `DIS_ID_USER` on the `PESANAN` table. All the data in the column will be lost.
  - You are about to drop the column `ID_DISKON` on the `PESANAN` table. All the data in the column will be lost.

*/
BEGIN TRY

BEGIN TRAN;

-- AlterTable
ALTER TABLE [dbo].[PESANAN] DROP COLUMN [DIS_ID_PESANAN],
[DIS_ID_USER],
[ID_DISKON];

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
