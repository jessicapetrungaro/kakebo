import { Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { AddExpenseComponent } from './add-expense.component';
import { SummaryComponent } from './summary.component';
import { HomeComponent } from './home.component';
import { StoricoComponent } from './storico.component';
@Component({
  selector: 'app-root',
  imports: [MatTabsModule, HomeComponent, AddExpenseComponent, SummaryComponent, StoricoComponent],
  template: `
    <header>Kakebo</header>
    <mat-tab-group stretchTabs="true" class="tabs" animationDuration="250ms" [(selectedIndex)]="tab">
      <mat-tab label="Home"><app-home (aggiungi)="tab = 1" /></mat-tab>
      <mat-tab label="Aggiungi"><app-add-expense /></mat-tab>
      <mat-tab label="Mese"><app-summary /></mat-tab>
      <mat-tab label="Storico"><app-storico (modifica)="tab = 2" /></mat-tab>
    </mat-tab-group>`,
  styles: [`
    header{padding:18px 22px 6px;font-size:13px;letter-spacing:.32em;text-transform:uppercase;font-weight:600;text-align:center;color:var(--ink)}
    .tabs{--mat-tab-active-label-text-color:var(--ink);--mat-tab-inactive-label-text-color:var(--muted);
          --mat-tab-active-indicator-color:var(--ink);--mat-tab-active-focus-label-text-color:var(--ink);
          --mat-tab-active-hover-label-text-color:var(--ink);--mat-tab-active-focus-indicator-color:var(--ink);
          --mat-tab-active-hover-indicator-color:var(--ink);--mat-tab-active-indicator-height:1.5px;
          --mat-tab-divider-color:var(--line);--mat-tab-label-text-weight:500;--mat-tab-label-text-size:14px}  `],
})
export class App {
  tab = 0;
  constructor() {
    navigator.storage?.persist?.();
  }
}
