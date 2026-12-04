import { Component } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTabsModule } from '@angular/material/tabs';
import { AddExpenseComponent } from './add-expense.component';
import { SummaryComponent } from './summary.component';

@Component({
  selector: 'app-root',
  imports: [MatToolbarModule, MatTabsModule, AddExpenseComponent, SummaryComponent],
  template: `
    <mat-toolbar color="primary">Kakebo</mat-toolbar>
    <mat-tab-group stretchTabs="true">
      <mat-tab label="Aggiungi"><app-add-expense /></mat-tab>
      <mat-tab label="Mese"><app-summary /></mat-tab>
    </mat-tab-group>`,
})
export class App {
  constructor() {
    navigator.storage?.persist?.();
  }
}