<?php
namespace App\Exports;

use Maatwebsite\Excel\Concerns\WithMultipleSheets;

class IncomingTransactionsExport implements WithMultipleSheets
{
    protected $summaryRows;
    protected $dataRows;
    protected $title;

    public function __construct(array $summaryRows, array $dataRows, string $title = 'Incoming Transactions Report')
    {
        $this->summaryRows = $summaryRows;
        $this->dataRows = $dataRows;
        $this->title = $title;
    }

    public function sheets(): array
    {
        return [
            new \App\Exports\Sheets\SummarySheet($this->summaryRows, $this->title),
            new \App\Exports\Sheets\DataSheet($this->dataRows),
        ];
    }
}
